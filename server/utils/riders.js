// Rider banate / badalte waqt input ki jaanch. Database se alag rakha hai taake test aasan ho.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_RE = /^[\d+\-\s()]+$/;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// partial = true (update): sirf wahi fields jaanchte hain jo bheji gayi hon.
// partial = false (create): name, email, phone, city, password sab zaroori.
function validateRiderInput(body, { partial = false } = {}) {
  const input = body && typeof body === 'object' ? body : {};
  const value = {};
  const errors = [];
  const check = (key) => !partial || input[key] !== undefined;

  if (check('name')) {
    const name = text(input.name);
    if (name.length < 2 || name.length > 60) errors.push('Name must be 2 to 60 characters');
    else value.name = name;
  }

  if (check('email') && !partial) {
    const email = text(input.email).toLowerCase();
    if (!EMAIL_RE.test(email)) errors.push('Enter a valid email address');
    else value.email = email;
  }

  if (check('phone')) {
    const phone = text(input.phone);
    const digits = phone.replace(/\D/g, '');
    if (!PHONE_CHARS_RE.test(phone) || digits.length < 10 || digits.length > 15) {
      errors.push('Enter a valid phone number (10 to 15 digits)');
    } else value.phone = phone;
  }

  if (check('city')) {
    const city = text(input.city);
    if (city.length < 2 || city.length > 40) errors.push('City must be 2 to 40 characters');
    else value.city = city;
  }

  if (check('password')) {
    const password = input.password;
    // bcrypt sirf pehle 72 bytes dekhta hai
    if (typeof password !== 'string' || password.length < 6 || Buffer.byteLength(password) > 72) {
      errors.push('Password must be 6 to 72 characters');
    } else value.password = password;
  }

  if (input.isActive !== undefined) {
    if (typeof input.isActive !== 'boolean') errors.push('isActive must be true or false');
    else value.isActive = input.isActive;
  }

  return { errors, value };
}

// Client ko jo rider ka rukh jata hai (password kabhi nahi)
function riderView(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    city: user.rider?.city || '',
    isActive: user.rider?.isActive !== false,
    createdAt: user.createdAt,
  };
}

module.exports = { validateRiderInput, riderView };
