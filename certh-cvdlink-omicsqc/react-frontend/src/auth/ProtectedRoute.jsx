import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

const ProtectedRoute = ({ allowedRoles }) => {
  const { user, loading, login } = useAuth();
  if (loading) return (<div>Loading...</div>)
  if (!user) {
    //if not logged in, send to login
    return <Navigate to="/login" />;
    //login(); // redirects to Keycloak instead of /login
    return null;
  }

  if (!allowedRoles.some(role => user.roles.includes(role))) {
    // if logged in but not authorized, send to unauthorized
    return <Navigate to="/unauthorized" />;
  }
  // If authorized, render whatever is declared in the App.js
  return <Outlet />;
};

export default ProtectedRoute;
