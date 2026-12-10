const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { getMenuConfig } = require('../menuConfig');

const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MENU_STYLES = ['normal', 'highlight', 'sale'];

// Public: store menu & product categories (clients hide items where isActive is false)
router.get('/', (req, res) => {
  res.json({ success: true, ...getMenuConfig() });
});

// ADMIN: update categories and/or header menu
router.put('/', requireAdmin, (req, res) => {
  const current = getMenuConfig();
  const { categories, menu } = req.body;
  let nextCategories = current.categories;
  let nextMenu = current.menu;

  if (categories !== undefined) {
    if (!Array.isArray(categories) || categories.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one category is required.' });
    }

    const seen = new Set();
    nextCategories = [];
    for (const c of categories) {
      const id = String(c.id || '').trim().toLowerCase();
      const label = String(c.label || '').trim();
      if (!label) {
        return res.status(400).json({ success: false, message: 'Every category needs a name.' });
      }
      if (!SLUG_REGEX.test(id)) {
        return res.status(400).json({
          success: false,
          message: `Invalid category key "${id}". Use lowercase letters, numbers and hyphens only.`
        });
      }
      if (seen.has(id)) {
        return res.status(400).json({ success: false, message: `Duplicate category key "${id}".` });
      }
      seen.add(id);
      nextCategories.push({ id, label, isActive: c.isActive !== false });
    }

    // A category that still has products cannot be removed
    const orphaned = [...new Set(db.find('products').map((p) => p.category))].filter((id) => !seen.has(id));
    if (orphaned.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot remove category "${orphaned.join('", "')}" because products still use it. Move or delete those products first, or just hide the category.`
      });
    }
  }

  if (menu !== undefined) {
    if (!Array.isArray(menu)) {
      return res.status(400).json({ success: false, message: 'Menu must be a list.' });
    }

    nextMenu = [];
    for (const m of menu) {
      const name = String(m.name || '').trim();
      const path = String(m.path || '').trim();
      if (!name) {
        return res.status(400).json({ success: false, message: 'Every menu item needs a name.' });
      }
      if (!path.startsWith('/') || path.startsWith('//')) {
        return res.status(400).json({
          success: false,
          message: `Link for "${name}" must start with a single "/" (for example /shop?category=toys).`
        });
      }
      nextMenu.push({
        id: m.id || `menu_${uuidv4().slice(0, 8)}`,
        name,
        icon: String(m.icon || '').trim(),
        path,
        style: MENU_STYLES.includes(m.style) ? m.style : 'normal',
        isActive: m.isActive !== false
      });
    }
  }

  const updated = { categories: nextCategories, menu: nextMenu, updatedAt: new Date().toISOString() };
  db.set('menuConfig', updated);

  res.json({ success: true, message: 'Menu & categories updated successfully', ...updated });
});

module.exports = router;
