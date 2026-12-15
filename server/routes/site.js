const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

// Logos are stored in the database as data URLs (no dependency on the server's disk)
const LOGO_DATA_URL = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const MAX_LOGO_CHARS = 1_500_000; // ~1.1 MB of image data

const getSiteSettings = () => db.get('siteSettings', { logo: null });

// Public: current custom logo (null means "use the built-in logo")
router.get('/logo', (req, res) => {
  const { logo, updatedAt } = getSiteSettings();
  res.json({ success: true, logo: logo || null, updatedAt: updatedAt || null });
});

// ADMIN: upload / replace the logo
router.put('/logo', requireAdmin, (req, res) => {
  const { logo } = req.body;

  if (typeof logo !== 'string' || !LOGO_DATA_URL.test(logo)) {
    return res.status(400).json({
      success: false,
      message: 'Please upload a PNG, JPG, WebP, GIF or SVG image.'
    });
  }
  if (logo.length > MAX_LOGO_CHARS) {
    return res.status(400).json({
      success: false,
      message: 'This image is too large. Please use a logo under 1 MB.'
    });
  }

  const updated = { ...getSiteSettings(), logo, updatedAt: new Date().toISOString() };
  db.set('siteSettings', updated);
  res.json({ success: true, message: 'Logo updated successfully', logo, updatedAt: updated.updatedAt });
});

// ADMIN: remove the custom logo and go back to the built-in one
router.delete('/logo', requireAdmin, (req, res) => {
  const updated = { ...getSiteSettings(), logo: null, updatedAt: new Date().toISOString() };
  db.set('siteSettings', updated);
  res.json({ success: true, message: 'Logo reset to the default', logo: null, updatedAt: updated.updatedAt });
});

// GET Store Contact & Default Billing Address (Dynamically from yuva@yuvaattire.com or primary admin account)
router.get('/store-info', (req, res) => {
  const allUsers = db.find('users');
  const adminUser =
    allUsers.find((u) => u.email?.toLowerCase() === 'yuva@yuvaattire.com') ||
    allUsers.find((u) => u.role === 'admin') ||
    allUsers[0];

  const defaultAddr = adminUser?.addresses?.find((a) => a.isDefault) || adminUser?.addresses?.[0] || {
    name: adminUser?.name || 'Yuva Attire',
    street: 'Arya Samaj Mandir, Station Road, Rau',
    city: 'Indore',
    state: 'Madhya Pradesh',
    pincode: '453441',
    phone: '+91 8839140189'
  };

  const addressParts = [defaultAddr.street, defaultAddr.city, defaultAddr.state, defaultAddr.pincode].filter(Boolean);
  const formattedAddress = addressParts.join(', ');
  const storePhone = defaultAddr.phone || adminUser?.phone || '+91 8839140189';
  const storeEmail = adminUser?.email || 'yuva@yuvaattire.com';

  res.json({
    success: true,
    storeInfo: {
      storeName: 'YUVA ATTIRE KIDS STORE',
      contactName: defaultAddr.name || adminUser?.name || 'Yuva Attire',
      email: storeEmail,
      phone: storePhone,
      street: defaultAddr.street || '',
      city: defaultAddr.city || '',
      state: defaultAddr.state || '',
      pincode: defaultAddr.pincode || '',
      formattedAddress: formattedAddress || 'Arya Samaj Mandir, Station Road, Rau, Indore, Madhya Pradesh - 453441'
    }
  });
});

// PUT Store Contact & Invoice Header Settings
router.put('/store-info', requireAdmin, (req, res) => {
  const { storeName, contactName, email, phone, street, city, state, pincode, gstin } = req.body;

  const allUsers = db.find('users');
  const adminUser =
    allUsers.find((u) => u.email?.toLowerCase() === 'yuva@yuvaattire.com') ||
    allUsers.find((u) => u.role === 'admin');

  if (adminUser) {
    const addresses = Array.isArray(adminUser.addresses) && adminUser.addresses.length > 0 ? [...adminUser.addresses] : [];
    const defaultIndex = Math.max(0, addresses.findIndex((a) => a.isDefault));

    const updatedDefaultAddr = {
      id: addresses[defaultIndex]?.id || 'addr_store_01',
      name: contactName || adminUser.name,
      street: street || addresses[defaultIndex]?.street || '',
      city: city || addresses[defaultIndex]?.city || '',
      state: state || addresses[defaultIndex]?.state || '',
      pincode: pincode || addresses[defaultIndex]?.pincode || '',
      phone: phone || adminUser.phone || '',
      isDefault: true
    };

    if (addresses.length > 0) {
      addresses[defaultIndex] = updatedDefaultAddr;
    } else {
      addresses.push(updatedDefaultAddr);
    }

    db.updateById('users', adminUser.id, {
      name: contactName || adminUser.name,
      phone: phone || adminUser.phone,
      gstin: gstin || '',
      addresses
    });
  }

  res.json({
    success: true,
    message: 'Store billing info updated successfully'
  });
});

module.exports = router;