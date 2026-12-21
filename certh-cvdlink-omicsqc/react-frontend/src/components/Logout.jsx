import React from 'react';
import { useAuth } from '../auth/AuthContext';

const LogoutButton = () => {
  const { logout } = useAuth(); // Get logout function from AuthContext

  return (
    <button onClick={logout}>Logout</button>
  );
};

export default LogoutButton;
