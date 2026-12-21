const fs = require('fs');
const path = require('path');


const logFileName = process.env.LOG_FILE || 'requests.log';
// Create logs directory if it doesn't exist
const logsDir = path.join('/app', 'logs');
console.log('Logs directory path:', logsDir);
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Log file path
const logFilePath = path.join(logsDir, logFileName);
console.log('Log file path:', logFilePath);
// Logging function
function logRequest(message) {
  const timestamp = new Date().toISOString();
  const logEntry = `${message}\n`;
  
  // Write to file
  fs.appendFile(logFilePath, logEntry, (err) => {
    if (err) console.error('Error writing to log file:', err);
  });
  
  // Also log to console
  //console.log(message);
}

module.exports = { logRequest };