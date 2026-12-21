import React, { createContext, useContext, useState, useEffect, useRef, use } from 'react';
import { useNavigate } from 'react-router-dom';
import keycloak from './keycloackConfig';
import { pingAuthMe, logoutRequest } from '../services/apiservice';


const tokenCheckTimer = import.meta.env.VITE_TOKEN_CHECK_INTERVAL || 45 * 60 * 1000
//previous work


const DEV_BYPASS_AUTH = import.meta.env.VITE_DEV_BYPASS_AUTH === 'true';

const MOCK_USER = {
  username: 'testuser',
  roles: ['RESEARCHER'],
  id: 'dev-00000-00000-00000',
};

const AuthContext = createContext();


export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);  // user info, unlogged initial state
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const refreshTimerRef = useRef(null);

  //KEYCLOAK
  // useEffect(() => {
  //   if (DEV_BYPASS_AUTH) {
  //     setUser(MOCK_USER);
  //     setLoading(false);
  //     return;
  //   }
  //   initKeycloak();
  // }, []);

  // const initKeycloak = async () => {
  //   try {
  //     const authenticated = await keycloak.init({
  //       onLoad: 'check-sso',
  //       pkceMethod: 'S256',
  //       silentCheckSsoRedirectUri: window.location.origin + '/silent-check-sso.html',
  //     });

  //     if (authenticated) {
  //       setUserFromToken();
  //       scheduleTokenRefresh();
  //     }
  //   } catch (error) {
  //     console.error('Keycloak init failed:', error);
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  //KEYCLOAK
  // const setUserFromToken = () => {
  //   const parsed = keycloak.tokenParsed;
  //   //console.log('keycloak parsed',parsed)
  //   setUser({
  //     username: parsed.preferred_username,
  //     roles: parsed.realm_access?.roles || [],
  //     id: parsed.sub,
  //   });
  // };
//KEYCLOAK
  // const scheduleTokenRefresh = () => {
  //   setInterval(async () => {
  //     try {
  //       const refreshed = await keycloak.updateToken(60);
  //       if (refreshed) {
  //         console.log('Token refreshed');
  //         setUserFromToken();
  //       }
  //     } catch {
  //       console.error('Token refresh failed, logging out');
  //       logout();
  //     }
  //   }, 30000); // check every 30 seconds
  // };
// KEYCLOAK 
  // const login = () => {
  //   if (DEV_BYPASS_AUTH) return;
  //   keycloak.login();
  // };

// KEYCLOAK
//   const logout = () => {
//     console.log('keycloak authenticated:', keycloak.authenticated);
//     if (DEV_BYPASS_AUTH) {
//       console.log('taking bypass branch');
//       setUser(null);
//       return;
//     }
//     console.log('calling keycloak.logout');
//     keycloak.logout({ redirectUri: window.location.origin });
// };

  // Set interval for refreshing token before it expires
  
  
  //checks if the user is logged everytime AuthContext is called
  useEffect(() => {
    getUserFromServer()
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [])

  async function getUserFromServer() {
    try {
      const response = await pingAuthMe()
      if (response.username) {
        let userData = { username: response.username, roles: response.roles, id: response.id }
        setUser(userData);
        resetRefreshTimer();
      } else {
        setUser(null)
      }

    } catch (err) {
      console.error("Auth fetch failed:", err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  const resetRefreshTimer = () => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    // Call /me again in ~14 minutes (assuming 15m expiry)
    refreshTimerRef.current = setTimeout(() => {
      console.log('Refreshing session token...');
      getUserFromServer();
    },  tokenCheckTimer); // 45 minutes
  };

  const login = (userData) => {
    //store the token to localstorage -- not needed in prod
    //localStorage.setItem('jwtToken', userData.token);
    //get the user roles from the jwt token -- not needed in prod, roles returned on request
    // const userRoles = getUserRoleFromToken(userData.token)
    //userData.role = userRoles
    setUser(userData);
    let userRole = userData.roles[0]
    resetRefreshTimer()
    // console.log('userData', userData)
    // console.log('userrole',userData.roles)
    switch (userRole) {
      case "CLINICIAN":
        navigate('/models');
        break;
      case "RESEARCHER":
        navigate('/models');
        break;
      // case "ADMIN":
      //   navigate('/users')
      //   break;
      default: navigate('/models'); console.log('default'); break;
    }
    //redirect the logged in user
  };


  const logout = async () => {
    await logoutRequest()
    // Clear frontend state regardless of backend response
    setUser(null);
    navigate('/login');
  };


  return (
    <AuthContext.Provider value={{ user, login, logout, loading, keycloak }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
