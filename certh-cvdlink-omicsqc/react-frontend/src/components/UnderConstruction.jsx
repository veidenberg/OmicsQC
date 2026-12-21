import React, { useEffect } from 'react';
import { FaTools } from 'react-icons/fa';

function UnderConstruction() {
  useEffect(() => {
    document.title = "Page Under Construction";
  }, []);

  return (
    <div className="container d-flex flex-column justify-content-center align-items-center text-dark" style={{ minHeight: '80vh' }}>
      <div className="text-center p-5 bg-background-gray rounded-4 shadow-lg">
        <FaTools size={60} className="mb-4 text-warning" />
        <h1 className="mb-3">This page is currently under construction</h1>
        <p className="lead">We're working hard to bring this feature to life. Please check back later!</p>
        <p className="text-muted fst-italic">We apologize for the inconvenience.</p>
      </div>
    </div>
  );
}

export default UnderConstruction;
