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

module.exports = router;
