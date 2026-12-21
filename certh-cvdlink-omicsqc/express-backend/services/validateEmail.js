const RFC5322Regex = /^[-!#$%&'*+\/0-9=?A-Z^_a-z`{|}~](\.?[-!#$%&'*+\/0-9=?A-Z^_a-z`{|}~])*@[a-zA-Z0-9](-*\.?[a-zA-Z0-9])*\.[a-zA-Z](-?[a-zA-Z0-9])+$/;


//from https://github.com/manishsaraan/email-validator
//TO BE DELETED
function validateEmail(email) {
  if (!email) return false;

  const emailParts = email.split('@');
  if (emailParts.length !== 2) return false;

  const [account, address] = emailParts;

  if (account.length > 64 || address.length > 255) return false;

  const domainParts = address.split('.');
  if (domainParts.some(part => part.length > 63)) return false;

  return RFC5322Regex.test(email);
}

module.exports = {validateEmail};