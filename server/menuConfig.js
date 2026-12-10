const db = require('./db');

// Defaults mirror the originally hardcoded store menu & categories.
// `categories[].id` is the value stored on products (product.category).
const defaultMenuConfig = {
  categories: [
    { id: 'clothing', label: 'Kids Clothing', isActive: true },
    { id: 'shoes', label: 'Footwear & Shoes', isActive: true },
    { id: 'toys', label: 'Toys & Games', isActive: true },
    { id: 'accessories', label: 'Bags & Accessories', isActive: true }
  ],
  // style: 'normal' | 'highlight' | 'sale'
  menu: [
    { id: 'menu_boys', name: 'Boys', icon: '👦', path: '/shop?gender=boys', style: 'normal', isActive: true },
    { id: 'menu_girls', name: 'Girls', icon: '👧', path: '/shop?gender=girls', style: 'normal', isActive: true },
    { id: 'menu_infants', name: 'Baby & Toddlers', icon: '👶', path: '/shop?gender=infants', style: 'normal', isActive: true },
    { id: 'menu_shoes', name: 'Footwear', icon: '👟', path: '/shop?category=shoes', style: 'normal', isActive: true },
    { id: 'menu_toys', name: 'Toys & Games', icon: '🧸', path: '/shop?category=toys', style: 'normal', isActive: true },
    { id: 'menu_accessories', name: 'Accessories', icon: '🎒', path: '/shop?category=accessories', style: 'normal', isActive: true },
    { id: 'menu_party', name: 'Party Wear', icon: '👑', path: '/shop?subCategory=party-wear', style: 'highlight', isActive: true },
    { id: 'menu_sale', name: 'Sale & Offers', icon: '🔥', path: '/shop?sort=discount', style: 'sale', isActive: true }
  ]
};

function getMenuConfig() {
  return db.get('menuConfig', defaultMenuConfig);
}

module.exports = { getMenuConfig, defaultMenuConfig };
