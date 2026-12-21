const jwt = require('jsonwebtoken');
// This file handles JWT auth for the backend and keycloak.
// It grabs the public key from KC on start and uses it to verify incoming requests.
// On verify failure, it refetches the key once (in case of rotation) with a 5min cooldown.
// we use the internal domain to get they PK
// and the public for the decode cause that's what actually matching the issuer


const devBypassAuth = process.env.DEV_AUTH_BYPASS === 'true';
const JWT_SECRET = process.env.JWT_SECRET || "5dc4aca8e0e8616b6870f98994af4e7c18ca5dfbfb28ae7ac67686dd786cfdc36db2f167ed96c13bc4dc5554090b80dea3ecc70b620f20840e11c11bd39e61e7bfc1bd389098c9504b685d942a325655a08588d9f2ad4f1d132a25fd562c649b3bbcd9355cd9f18ac2b7bd3b8b622ee50a21f997f3ec1c283a2a080da176347732dd262c810ea9aacc47f12abe24ad7665627b3f090d57312a62df7c87a4e6db440ce5e8fb0eed598a2f3c36a7ab8add669853b883fb55b85f0b72bffc63d56086b7dd77618ccc83eb145c9da7acb04b53700c7e928486881a1a217292ade490439d84211e6fbe337cc485545788a47d34910cc89702b4aaf99e877f181f8090";
const tokenExpirationTime = process.env.TOKEN_EXPIRATION_TIME || '60m'

/** KC IMPLEMENTATION */
let publicKey = null;
let lastKeyFetch = 0;
const kcRealmInternal = process.env.KC_REALM_URL_INTERNAL
const kcRealmPublic = process.env.KC_REALM_URL_PUBLIC
const KEY_REFETCH_COOLDOWN = 5 * 60 * 1000;
const USE_KEYCLOAK = process.env.USE_KEYCLOAK === 'true';

async function loadPublicKey() {
  if (!USE_KEYCLOAK) return;
  const res = await fetch(`${kcRealmInternal}`);
  const data = await res.json();
  publicKey = `-----BEGIN PUBLIC KEY-----\n${data.public_key}\n-----END PUBLIC KEY-----`;
  lastKeyFetch = Date.now();
  console.log('Keycloak public key loaded');
}

function verifyToken(token) {
  return jwt.verify(token, publicKey, {
    algorithms: ['RS256'],
    issuer: kcRealmPublic,
  });
}

async function authenticateToken(req, res, next) {
  //just set a random user for dev if the flag the by-pass is there
  if (devBypassAuth) {
    req.user = { id: 'dev-user', username: 'dev', roles: ['CLINICIAN', 'RESEARCHER'] };
    return next();
  }
  return USE_KEYCLOAK ? KCAuth(req, res, next) : JWTAuth(req, res, next);
}

function JWTAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: 'Missing token' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(401).json({ message: 'Token expired or invalid' });

    req.user = user;
    next();
  });
}

async function KCAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Missing token' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    req.user = {
      id: decoded.sub,
      username: decoded.preferred_username,
      email: decoded.email,
      roles: decoded.realm_access?.roles || [],
    };
    next();
  } catch (err) {
    if (Date.now() - lastKeyFetch > KEY_REFETCH_COOLDOWN) {
      try {
        await loadPublicKey();
        const decoded = verifyToken(token);
        req.user = {
          id: decoded.sub,
          username: decoded.preferred_username,
          email: decoded.email,
          roles: decoded.realm_access?.roles || [],
        };
        return next();
      } catch (retryErr) {
        // fall through
      }
    }
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}




function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: tokenExpirationTime });
}

function authenticateAndRefreshToken(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: 'Missing token' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });

    // Extend session: reissue token
    const newToken = generateToken({ username: user.username });
    res.cookie('token', newToken, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: false,
      path: '/'
    });

    req.user = user;
    next();
  });
}




function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || !Array.isArray(req.user.roles) || !req.user.roles.includes(role)) {
      return res.status(403).json({ message: 'User not authorized to view resource' });
    }
    next();
  };
}

function requireAnyRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !Array.isArray(req.user.roles)) {
      return res.status(403).json({ message: 'User not authorized to view resource' });
    }
    const hasRole = req.user.roles.some(role => allowedRoles.includes(role));
    if (!hasRole) {
      return res.status(403).json({ message: 'User not authorized to view resource' });
    }
    next();
  };
}

function getRawJWT(authHeader) {
  return authHeader?.split(' ')[1] || null
}

module.exports = {
  loadPublicKey,
  generateToken,
  authenticateToken,
  authenticateAndRefreshToken,
  requireRole,
  requireAnyRole,
  verifyToken,
  getRawJWT
};

