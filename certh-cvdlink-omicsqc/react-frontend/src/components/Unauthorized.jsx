import React, { useEffect } from 'react';
import { FaBan } from 'react-icons/fa';

function Unauthorized() {
  useEffect(() => {
    document.title = "Unauthorized";
  }, []);

  return (
    <div className="container d-flex flex-column text-dark justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
      <div className="text-center p-5 bg-background-gray rounded-4 shadow-lg">
        <FaBan size={60} className="mb-4 text-danger" />
        <h1 className="mb-3">Access Denied</h1>
        <p className="lead">403 - You are not authorized to view this page.</p>
        <p className="text-muted fst-italic">Please contact an administrator if you believe this is a mistake.</p>
      </div>
    </div>
  );
}

export default Unauthorized;
