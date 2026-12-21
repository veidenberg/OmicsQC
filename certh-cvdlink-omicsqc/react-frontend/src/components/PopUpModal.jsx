// PopUpModal.jsx
const PopUpModal = ({ show, title, message, onClose }) => {
  if (!show) return null;

 return (
  <div
    className={`modal show fade`}
    style={{ 
      display: 'block', 
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
    }}
    tabIndex="-1"
    role="dialog"
  >
    <div className={`modal-dialog modal-dialog-centered modal-md`} role="document">
      {/* Background shadow when active */}
      <div className={`modal-content`} style={{
        borderRadius: '16px',
        border: 'none',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
        overflow: 'hidden'
      }}>
        {/* header part */}
        <div className={`modal-header`} style={{
          //background: 'linear-gradient(90deg, #D34876)',
          background: '#324f3f',
          borderBottom: '1px solid #fefefe',
          padding: '1.25rem'
        }}>
          <h5 className={`modal-title fw-bold text-white mb-0`}>{title}</h5>
          <button 
            type="button" 
            className={`btn-close btn-close-white`}
            onClick={onClose}
          />
        </div>
        {/* middle part */}
        <div className={`modal-body bg-background`} style={{ padding: '1.5rem' }}>
          <p className={`mb-0 text-dark`}>{message}</p>
        </div>
        {/* bottom part */}
        <div className={`modal-footer bg-background`} style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e2e2ff' }}>
          <button
            type="button"
            className={`btn btn-aicogreentoaicopink px-4`}
            onClick={onClose}
            // style={{
            //   borderRadius: '8px',
            //   fontWeight: '600',
            //   background: 'linear-gradient(135deg, #D34876 0%, #3BCC8E 100%)',
            //   border: 'none'
            // }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  </div>
);
}

  export default PopUpModal;