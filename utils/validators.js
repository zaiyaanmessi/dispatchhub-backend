const validateEmail = (email) => {
    const re = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
    return re.test(String(email).toLowerCase());
  };
  
  const validatePassword = (password) => {
    // At least 6 characters
    return password && password.length >= 6;
  };
  
  const validatePhone = (phone) => {
    // Basic phone validation (10 digits)
    const re = /^\d{10}$/;
    return re.test(phone.replace(/[\s\-\(\)]/g, ''));
  };
  
  module.exports = {
    validateEmail,
    validatePassword,
    validatePhone
  };