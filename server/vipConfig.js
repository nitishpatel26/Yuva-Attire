const db = require('./db');

// Single source of truth for VIP Club price, discount, duration & benefits.
// The admin edits these under "VIP Club Settings"; the defaults apply only until first saved.
const defaultVipConfig = {
  price: 1000,
  discountPercentage: 15,
  durationDays: 365,
  durationLabel: '1 Year (365 Days)',
  isActive: true,
  benefits: [
    'Flat Extra Discount OFF on every single order (No upper limit)',
    'Free Express Shipping with zero minimum order value',
    'Early 24-Hour VIP Access to Mega Sales & Festive Drops',
    'Special ₹500 Birthday Gift Voucher for your child',
    'Dedicated 24/7 Priority Parent Support & Quick Exchanges'
  ]
};

function getVipConfig() {
  return db.get('vipConfig', defaultVipConfig);
}

module.exports = { getVipConfig, defaultVipConfig };
