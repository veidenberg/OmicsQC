// services/ApiResponse.js
class ApiResponse {
  constructor({ success = true, message = '', data = null, error = null }) {
    this.success = success
    this.message = message
    this.data = data
    this.error = error
  }
  static ok(data, message = '') {
    return new ApiResponse({ success: true, message, data })
  }
  static fail(message, error = null) {
    return new ApiResponse({ success: false, message, error })
  }
}


module.exports = ApiResponse