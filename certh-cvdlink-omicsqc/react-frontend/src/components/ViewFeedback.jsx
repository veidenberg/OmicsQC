import React, { useState, useEffect } from 'react'
import { getUserFeedback } from '../services/apiservice' // You'll need to create this

function ViewFeedback() {
  const [feedbacks, setFeedbacks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedFeedback, setSelectedFeedback] = useState(null)
  const [showPreviewPopUp, setShowPreviewPopUp] = useState(false)
  
  // Filter states
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [sortOrder, setSortOrder] = useState('newest')
  
  // View toggle
  const [switchIsChecked, setSwitchIsChecked] = useState(false)
  const [switchMessage, setSwitchMessage] = useState('List')

  useEffect(() => {
    document.title = "Feedback Management"
    fetchFeedback()
  }, [roleFilter, sortOrder])

  const fetchFeedback = async () => {
    try {
      setLoading(true)
      const response = await getUserFeedback()
      console.log('eh', response.data)
      setFeedbacks(response.data || [])
      setError('')
    } catch (err) {
      setError('Failed to load feedback. Please try again.')
      console.error('Error fetching feedback:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleViewFeedback = (feedback) => {
    setSelectedFeedback(feedback)
    setShowPreviewPopUp(true)
  }

  const cleanupPreviewModal = () => {
    setShowPreviewPopUp(false)
    setSelectedFeedback(null)
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const truncateText = (text, maxLength = 60) => {
    if (text.length <= maxLength) return text
    return text.substring(0, maxLength) + '...'
  }

  const getRoleBadgeClass = (role) => {
    switch (role) {
      case 'RESEARCHER':
        return 'bg-primary'
      case 'CLINICIAN':
        return 'bg-success'
      case 'ADMIN':
        return 'bg-danger'
      default:
        return 'bg-secondary'
    }
  }

  function handleSwitchChange(e) {
    setSwitchIsChecked(e.target.checked)
    setSwitchMessage(switchIsChecked ? 'List' : 'Cards')
  }

  const FeedbackCard = ({ feedback, onClick }) => (
    <div 
      className="card h-100 shadow-sm" 
      style={{ cursor: 'pointer', minWidth: '280px', maxWidth: '320px' }}
      onClick={() => onClick(feedback)}
    >
      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <span className={`badge ${getRoleBadgeClass(feedback.feedbackRole)} mb-2`}>
            {feedback.feedbackRole}
          </span>
          <small className="text-muted">{formatDate(feedback.createdAt)}</small>
        </div>
        <p className="card-text flex-grow-1">{truncateText(feedback.feedbackText, 120)}</p>
        <div className="mt-auto">
          <button className="btn btn-outline-primary btn-sm">
            <i className="bi bi-eye me-1"></i>
            View Details
          </button>
        </div>
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className='mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray' style={{ width: '96%', minHeight: '80vh' }}>
        <h3 className="mb-4 text-center text-dark">Loading feedback, please wait.</h3>
        <hr className="my-4 opacity-50" />
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray' style={{ width: '96%', minHeight: '80vh' }}>
      <h3 className="mb-4 text-center text-dark">Feedback Management</h3>

      {/* Toolbar */}
      <div className='border rounded-5 p-3 bg-background-white'>
        {/* View toggle */}
      <div className="d-flex align-items-center gap-3 mb-3">
        {/* <div className="form-check form-switch text-dark d-flex align-items-center">
          <input
            className="form-check-input me-2"
            type="checkbox"
            id="checkNativeSwitch"
            checked={switchIsChecked}
            onChange={handleSwitchChange}
          />
          <label className="form-check-label mb-0" htmlFor="checkNativeSwitch">
            View {switchMessage}
          </label>
        </div> */}
      </div>
      {/* Filters above table */}
            <div className="d-flex gap-3 mb-3 align-items-center">
              <div style={{ minWidth: '150px' }}>
                <select
                  className="form-select form-select-sm"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="ALL">All Roles</option>
                  <option value="RESEARCHER">RESEARCHER</option>
                  <option value="CLINICIAN">CLINICIAN</option>
                </select>
              </div>
              
              <div style={{ minWidth: '150px' }}>
                <select
                  className="form-select form-select-sm"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
              
              <button 
                className="btn btn-projectcolored btn-sm"
                onClick={fetchFeedback}
                disabled={loading}
              >
                <i className="bi bi-arrow-clockwise me-2"></i>
                Refresh
              </button>
            </div>
</div>
      <hr className="my-1 opacity-50" />

      {/* Error State */}
      {error && (
        <div className="alert alert-danger" role="alert">
          <i className="bi bi-exclamation-triangle me-2"></i>
          {error}
        </div>
      )}

      {/* Content */}
      <div className="text-dark">
        {feedbacks.length === 0 ? (
          <p className="text-center">No feedback found.</p>
        ) : switchIsChecked ? (
          // Card View
          <div className="d-flex flex-wrap gap-3 justify-content-center mb-4">
            {feedbacks.map(feedback => (
              <FeedbackCard
                key={feedback._id}
                feedback={feedback}
                onClick={handleViewFeedback}
              />
            ))}
          </div>
        ) : (
          // List View
          <div className="table-responsive border bg-background-white rounded-5 p-2" style={{ overflowY: 'auto', maxHeight: '78vh' }}>
             <table className='table table-hover align-middle mx-auto table-noborder unbold-header table-borderless' style={{ maxWidth: '99%' }}>
              <thead>
                <tr className="text-center border-bottom">
                  <th scope="col" ></th>
                  <th scope="col" >Date</th>
                  <th scope="col" >Role</th>
                  <th scope="col" >Feedback Preview</th>
                  <th scope="col" >Actions</th>
                </tr>
              </thead>
              <tbody>
                {feedbacks.map((feedback, index) => (
                  <tr key={feedback._id} className="text-center border-top">
                    <th scope="row">{index + 1}</th>
                    <td className="text-nowrap">{formatDate(feedback.createdAt)}</td>
                    <td>
                      <span className={`badge ${getRoleBadgeClass(feedback.feedbackRole)}`}>
                        {feedback.feedbackRole}
                      </span>
                    </td>
                    <td>{truncateText(feedback.feedbackText)}</td>
                    <td>
                      <button
                        className="btn btn-sm btn-projectcolored"
                        onClick={() => handleViewFeedback(feedback)}
                      >
                        <i className="bi bi-eye me-1"></i>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal for Full Feedback View */}
      {showPreviewPopUp && selectedFeedback && (
        <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-xl modal-dialog-centered" style={{ minWidth: "90vw", minHeight: "90vh" }}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Feedback Details</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={cleanupPreviewModal}
                  aria-label="Close"
                ></button>
              </div>
              
              <div className="modal-body d-flex gap-4" style={{ minHeight: '75vh' }}>
                <div className="flex-grow-1 border p-3">
                  <div className="mb-3">
                    <h5>Feedback Content</h5>
                    <div className="bg-light p-4 rounded" style={{ whiteSpace: 'pre-wrap', minHeight: '60vh', fontSize: '1.1rem' }}>
                      {selectedFeedback.feedbackText}
                    </div>
                  </div>
                </div>
                
                <div className="flex-grow-1 border p-3" style={{ maxWidth: '35vw' }}>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="mb-0">Feedback Details</h5>
                  </div>

                  <div className="mb-3">
                    <p><strong>Submitted by:</strong></p>
                    <span className={`badge ${getRoleBadgeClass(selectedFeedback.feedbackRole)} fs-6`}>
                      {selectedFeedback.feedbackRole}
                    </span>
                  </div>
                  
                  <div className="mb-3">
                    <p><strong>Date:</strong></p>
                    <p>{formatDate(selectedFeedback.createdAt)}</p>
                  </div>

                  {selectedFeedback.userId && (
                    <div className="mb-3">
                      <p><strong>User ID:</strong></p>
                      <p>{selectedFeedback.userId}</p>
                    </div>
                  )}

                  {selectedFeedback.category && (
                    <div className="mb-3">
                      <p><strong>Category:</strong></p>
                      <p>{selectedFeedback.category}</p>
                    </div>
                  )}

                  {selectedFeedback.priority && (
                    <div className="mb-3">
                      <p><strong>Priority:</strong></p>
                      <span className={`badge ${selectedFeedback.priority === 'High' ? 'bg-danger' : selectedFeedback.priority === 'Medium' ? 'bg-warning' : 'bg-info'}`}>
                        {selectedFeedback.priority}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={cleanupPreviewModal}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ViewFeedback