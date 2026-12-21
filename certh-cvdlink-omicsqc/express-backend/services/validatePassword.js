
// pass length: 12-64
// at least one number
// at least one special character
// at least one uppercase letter
// at least one lowercase letter

function validatePassword(password) {
  if (password.length < 12 || password.length > 64) {
    return 'Password must be 12-64 characters';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number';
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return 'Password must contain at least one special character';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter';
  }
  return null; // valid
}

module.exports = {validatePassword};