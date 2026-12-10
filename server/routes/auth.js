const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { JWT_SECRET, verifyToken } = require('../middleware/auth');

const MAX_RESET_ATTEMPTS = 5;
const RESET_LOCK_MS = 15 * 60 * 1000;
const resetAttempts = new Map(); // email -> { count, first }

// Register Customer (Validates email & required 10-digit mobile number, checks for duplicates)
router.post('/register', (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: 'Please enter your full name.' });
  }

  if (!email || !email.trim()) {
    return res.status(400).json({ success: false, message: 'Please enter your email address.' });
  }

  const cleanEmail = email.toLowerCase().trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
  }

  if (!phone || !phone.trim()) {
    return res.status(400).json({ success: false, message: 'Mobile number is required. Please enter a 10-digit mobile number.' });
  }

  const cleanPhone = phone.replace(/\D/g, '');
  if (cleanPhone.length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 10-digit mobile number.'
    });
  }

  if (!password || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters long.'
    });
  }

  // Duplicate Check 1: Email
  const existingEmail = db.findOne('users', (u) => u.email.toLowerCase() === cleanEmail);
  if (existingEmail) {
    return res.status(400).json({
      success: false,
      message: 'This email is already registered. Please sign in instead.'
    });
  }

  // Duplicate Check 2: Mobile Number
  const existingPhone = db.findOne('users', (u) => {
    if (!u.phone) return false;
    const uClean = u.phone.replace(/\D/g, '');
    return uClean.endsWith(cleanPhone.slice(-10));
  });
  if (existingPhone) {
    return res.status(400).json({
      success: false,
      message: 'This mobile number is already registered. Please sign in instead.'
    });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  const newUser = {
    id: `usr_${uuidv4().slice(0, 8)}`,
    name: name.trim(),
    email: cleanEmail,
    password: hashedPassword,
    role: 'customer',
    isVip: false,
    vipExpiry: null,
    phone: `+91 ${cleanPhone.slice(-10)}`,
    addresses: [],
    createdAt: new Date().toISOString()
  };

  db.insert('users', newUser);

  const token = jwt.sign(
    { id: newUser.id, email: newUser.email, role: newUser.role, name: newUser.name, isVip: newUser.isVip },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  const { password: _, ...userWithoutPassword } = newUser;
  res.status(201).json({
    success: true,
    message: 'Registered successfully!',
    token,
    user: userWithoutPassword
  });
});

// Login (Customer or Admin)
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }

  // Reload .env in case user changed ADMIN_EMAIL or ADMIN_PASSWORD recently
  try {
    const dotenv = require('dotenv');
    const path = require('path');
    dotenv.config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
    dotenv.config({ path: path.join(__dirname, '..', '.env'), override: true });
  } catch (e) {
    // ignore
  }

  const inputEmail = email.toLowerCase().trim();
  const envAdminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const envAdminPass = process.env.ADMIN_PASSWORD;

  // Direct environment admin match check (seamless PROD/Local switch)
  if (envAdminEmail && inputEmail === envAdminEmail && envAdminPass && password === envAdminPass) {
    let adminUser = db.findOne('users', (u) => u.email.toLowerCase() === envAdminEmail || u.role === 'admin');
    if (!adminUser) {
      adminUser = {
        id: 'usr_admin_01',
        name: 'Yuva Admin',
        email: envAdminEmail,
        password: bcrypt.hashSync(envAdminPass, 10),
        role: 'admin',
        isVip: true,
        phone: '+91 9876543210',
        addresses: [],
        createdAt: new Date().toISOString()
      };
      db.insert('users', adminUser);
    }

    const token = jwt.sign(
      { id: adminUser.id, email: adminUser.email, role: 'admin', name: adminUser.name, isVip: true },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const { password: _, ...userWithoutPassword } = adminUser;
    return res.json({
      success: true,
      message: 'Logged in successfully as Administrator',
      token,
      user: userWithoutPassword
    });
  }

  const user = db.findOne('users', (u) => u.email.toLowerCase() === inputEmail);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }

  const isMatch = bcrypt.compareSync(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }

  // Check VIP expiration
  let isVip = user.isVip;
  if (user.isVip && user.vipExpiry) {
    if (new Date(user.vipExpiry) < new Date()) {
      isVip = false;
      db.updateById('users', user.id, { isVip: false });
    }
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, isVip },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  const { password: _, ...userWithoutPassword } = user;
  userWithoutPassword.isVip = isVip;

  res.json({
    success: true,
    message: 'Logged in successfully',
    token,
    user: userWithoutPassword
  });
});

// Reset Password: the user confirms the registered email + mobile number, then sets a new password (no email/SMS is sent)
router.post('/reset-password', (req, res) => {
  const { email, phone, password, confirmPassword } = req.body;

  if (!email || !email.trim() || !phone || !phone.trim()) {
    return res.status(400).json({ success: false, message: 'Please enter your registered email and mobile number.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ success: false, message: 'Passwords do not match.' });
  }

  const cleanEmail = email.toLowerCase().trim();

  // Limit guessing: max 5 failed attempts per email per 15 minutes
  const attempt = resetAttempts.get(cleanEmail);
  if (attempt && attempt.count >= MAX_RESET_ATTEMPTS && Date.now() - attempt.first < RESET_LOCK_MS) {
    return res.status(429).json({ success: false, message: 'Too many attempts. Please try again after 15 minutes.' });
  }

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const user = db.findOne('users', (u) => u.email.toLowerCase() === cleanEmail);
  const phoneMatches = !!user && !!user.phone && user.phone.replace(/\D/g, '').slice(-10) === cleanPhone;

  // Admin password is managed through ADMIN_PASSWORD in the environment, so it is not reset here
  if (!user || user.role === 'admin' || cleanPhone.length < 10 || !phoneMatches) {
    const prev = attempt && Date.now() - attempt.first < RESET_LOCK_MS ? attempt : { count: 0, first: Date.now() };
    resetAttempts.set(cleanEmail, { count: prev.count + 1, first: prev.first });
    return res.status(400).json({
      success: false,
      message: 'We could not verify these details. Please check your email and mobile number.'
    });
  }

  resetAttempts.delete(cleanEmail);
  db.updateById('users', user.id, { password: bcrypt.hashSync(password, 10) });

  res.json({ success: true, message: 'Password updated successfully. You can now sign in with your new password.' });
});

// Get Current User Profile
router.get('/me', verifyToken, (req, res) => {
  const user = db.findById('users', req.user.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  // Check VIP expiration
  let isVip = user.isVip;
  if (user.isVip && user.vipExpiry) {
    if (new Date(user.vipExpiry) < new Date()) {
      isVip = false;
      db.updateById('users', user.id, { isVip: false });
    }
  }

  const { password: _, ...userWithoutPassword } = user;
  userWithoutPassword.isVip = isVip;

  // Add counts
  const userOrders = db.find('orders', (o) => o.userId === user.id);
  const userWishlist = db.data.wishlists[user.id] || [];

  res.json({
    success: true,
    user: {
      ...userWithoutPassword,
      ordersCount: userOrders.length,
      wishlistCount: userWishlist.length
    }
  });
});

// Update Profile
router.put('/profile', verifyToken, (req, res) => {
  const { name, phone, addresses } = req.body;
  const updates = {};
  if (name) updates.name = name;
  if (phone !== undefined) updates.phone = phone;
  if (addresses !== undefined) updates.addresses = addresses;

  const updatedUser = db.updateById('users', req.user.id, updates);
  if (!updatedUser) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  const { password: _, ...userWithoutPassword } = updatedUser;
  res.json({ success: true, message: 'Profile updated', user: userWithoutPassword });
});

// ---------- Saved delivery addresses (customer address book) ----------
const MAX_ADDRESSES = 10;

// Validates and normalises an address submitted by the customer
function buildAddress(body, user, existing = {}) {
  const street = String(body.street || '').trim();
  const city = String(body.city || '').trim();
  const state = String(body.state || '').trim();
  const pincode = String(body.pincode || '').trim();

  if (!street || !city || !state) {
    return { error: 'Street, city and state are required.' };
  }
  if (!/^\d{6}$/.test(pincode)) {
    return { error: 'Pincode must be 6 digits.' };
  }

  return {
    address: {
      id: existing.id || `addr_${uuidv4().slice(0, 6)}`,
      name: String(body.name || '').trim() || user.name,
      street,
      city,
      state,
      pincode,
      phone: String(body.phone || '').trim() || user.phone || '',
      isDefault: Boolean(body.isDefault)
    }
  };
}

const publicUser = (user) => {
  const { password: _, ...rest } = user;
  return rest;
};

// Add a new address (an identical street + pincode is not saved twice)
router.post('/address', verifyToken, (req, res) => {
  const user = db.findById('users', req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const { address, error } = buildAddress(req.body, user);
  if (error) return res.status(400).json({ success: false, message: error });

  const addresses = user.addresses || [];
  const duplicate = addresses.find(
    (a) => a.pincode === address.pincode && String(a.street).toLowerCase() === address.street.toLowerCase()
  );
  if (duplicate) {
    return res.json({ success: true, message: 'This address is already saved', address: duplicate, addresses, user: publicUser(user) });
  }
  if (addresses.length >= MAX_ADDRESSES) {
    return res.status(400).json({ success: false, message: `You can save up to ${MAX_ADDRESSES} addresses. Please delete one first.` });
  }

  // The first address, or one marked as default, becomes the default
  let next = addresses;
  if (address.isDefault || addresses.length === 0) {
    address.isDefault = true;
    next = addresses.map((a) => ({ ...a, isDefault: false }));
  }
  next = [...next, address];

  const updatedUser = db.updateById('users', user.id, { addresses: next });
  res.json({ success: true, message: 'Address saved', address, addresses: updatedUser.addresses, user: publicUser(updatedUser) });
});

// Edit a saved address
router.put('/address/:id', verifyToken, (req, res) => {
  const user = db.findById('users', req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const addresses = user.addresses || [];
  const index = addresses.findIndex((a) => a.id === req.params.id);
  if (index === -1) return res.status(404).json({ success: false, message: 'Address not found' });

  const { address, error } = buildAddress(req.body, user, addresses[index]);
  if (error) return res.status(400).json({ success: false, message: error });

  let next = addresses.map((a, i) => (i === index ? address : a));
  if (address.isDefault) {
    next = next.map((a, i) => ({ ...a, isDefault: i === index }));
  } else if (!next.some((a) => a.isDefault)) {
    next[index] = { ...next[index], isDefault: true };
  }

  const updatedUser = db.updateById('users', user.id, { addresses: next });
  res.json({ success: true, message: 'Address updated', address: next[index], addresses: updatedUser.addresses, user: publicUser(updatedUser) });
});

// Delete a saved address
router.delete('/address/:id', verifyToken, (req, res) => {
  const user = db.findById('users', req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const addresses = user.addresses || [];
  const remaining = addresses.filter((a) => a.id !== req.params.id);
  if (remaining.length === addresses.length) {
    return res.status(404).json({ success: false, message: 'Address not found' });
  }

  // Keep one default address if any remain
  if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
    remaining[0] = { ...remaining[0], isDefault: true };
  }

  const updatedUser = db.updateById('users', user.id, { addresses: remaining });
  res.json({ success: true, message: 'Address removed', addresses: updatedUser.addresses, user: publicUser(updatedUser) });
});

module.exports = router;
