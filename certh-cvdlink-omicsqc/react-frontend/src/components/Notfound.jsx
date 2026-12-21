import React, { useEffect } from 'react'

function Notfound() {
  useEffect(() => {
    document.title = "Page not found";
  }, []);
  return (
    <div className="container d-flex flex-column text-dark justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
      <div className="text-center p-5 bg-background-gray rounded-4 shadow-lg">
        {/* <FaBan size={60} className="mb-4 text-danger" /> */}
        <h1>404 - Page Not Found</h1>
        <p>Uh oh! The page you are looking for doesn't exist!</p>
        <p className="text-muted fst-italic">Please contact an administrator if you believe this is a mistake.</p>
      </div>
    </div>
  )
}

export default Notfound