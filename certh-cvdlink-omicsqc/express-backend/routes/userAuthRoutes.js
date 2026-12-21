var express = require('express');
var router = express.Router();
var bcrypt = require('bcrypt')
const { generateToken, authenticateToken } = require('../services/authServices.js');
const { validateEmail } = require('../services/validateEmail.js')
const { validatePassword } = require('../services/validatePassword.js')
const User = require('../schemas/UserSchema.js');
const ApiResponse = require('../services/ApiResponse')

const VALID_ROLES = process.env.VALID_ROLES || ['CLINICIAN', 'RESEARCHER']; 


//Routes for login and logout functions
class requestReturnMessage {
  constructor(message, error,code) {
    this.message = message
    this.error = Boolean(error)
    this.code = code
  }
  toJSON() {
    return {
      message: this.message,
      error: this.error ? 1 : 0,
      code: this.code
    };
  }
}


router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username }).select('+password +verificationId');


    //check that the user exists in the first place
    if (!user) {
      //return res.status(401).json({ message: 'Invalid username or password' })
      return res.status(401).json(new requestReturnMessage('Invalid username or password', true, 'INVALID_CREDENTIALS'));
    }
    //check that the passwords match
    const passCheck = await bcrypt.compare(password, user.password)
    if (!passCheck) {
      return res.status(401).json(new requestReturnMessage('Invalid username or password', true, 'INVALID_CREDENTIALS'));
    }

    // if (!user.isVerified) {
    //   return res.status(401).json({
    //     message: `Account not verified. Please check your email. `,
    //     verificationId: user.verificationId, // Include this for resend functionality,
    //     code: 'NOT_VERIFIED'
    //   });
    // }

    // if (user.adminapprovalpending) {
    //   return res.status(401).json({
    //     message: `Account not approved. Please wait for administrator to approve your account. `,
    //     verificationId: user.verificationId, // Include this for resend functionality,
    //     code: 'APPROVAL_PENDING'
    //   });
    // }

    // if (user.admindenied) {
    //   return res.status(401).json({
    //     message: `Account approval denied. Please contact the administrator to remediate the issue. `,
    //     verificationId: user.verificationId, // Include this for resend functionality,
    //     code: 'APPROVAL_DENIED'
    //   });
    // }

    //sendVerificationEmail('alexstyliad@iti.gr','123456')

    const token = generateToken({ userid: user._id, username: user.username, roles: user.roles });
    res.cookie('token', token, {
      httpOnly: true,
      secure: false, // true if using HTTPS
      sameSite: 'Lax',
      path: '/',
    });
    console.log(`User ${user.username} logged in.`)
    res.json({
      message: 'Successful login', user: {
        id: user._id,
        username: user.username,
        email: user.email,
        roles: user.roles
      },
      code: 'SUCCESS'
    });
  } catch (error) {
    console.log('Login error:', error)
    res.status(500).json(new requestReturnMessage('Server error', true, 'SERVER_ERROR'))
  }
});


router.post('/signup', async (req, res) => {
  const { username, email, password, name, surname, country, roles } = req.body || {}

  // Basic validation
  if (!username || !email || !password) {
    return res.status(400).json(ApiResponse.fail('Missing required fields', 'MISSING_FIELDS'));
  }

  if (!validateEmail(email)) {
    return res.status(400).json(ApiResponse.fail('Invalid email format', 'INVALID_EMAIL'));
  }

  if (password.length < 8 || password.length > 64) {
    return res.status(400).json(ApiResponse.fail('Password must be 8-64 characters', 'INVALID_PASSWORD_LENGTH'));
  }

  if (roles && !Array.isArray(roles)) {
    return res.status(400).json(ApiResponse.fail('Roles must be an array', 'INVALID_ROLES_TYPE'));
  }

  if (roles && roles.some(role => !VALID_ROLES.includes(role))) {
    return res.status(400).json(ApiResponse.fail('Stop hacking, hacker', 'INVALID_ROLE'));
  }

  try {
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });
    if (existingUser) {
      return res.status(409).json(ApiResponse.fail('Username or email already taken', 'USER_EXISTS'));
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({ username, email, password: hashedPassword, name, surname, country, roles });

    await user.save();
    console.log(`New user ${user.username} signed up as ${user.roles}`)
    res.status(200).json(ApiResponse.ok(null, 'User registration successful'));
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json(ApiResponse.fail('Server error', 'SERVER_ERROR'));
  }
});


router.post('/logout', (req, res) => {
  console.log(`User logged out.`)
  res.clearCookie('token', { path: '/' });
  res.json({ message: 'Logged out' });
});


router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userid).select('username email roles');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    console.log(`User ${user.username} refreshed the page.`)
    const token = generateToken({ userid: user._id, username: user.username, roles: user.roles });
    res.cookie('token', token, {
      httpOnly: true,
      secure: false, // true if using HTTPS
      sameSite: 'Lax',
      path: '/',
    });
    res.json({
      id: user._id,
      username: user.username,
      email: user.email,
      roles: user.roles
    });
  } catch (err) {
    console.error('Error in /me:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



module.exports = router;