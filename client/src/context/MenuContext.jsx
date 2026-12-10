import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Fallback used until /api/menu responds (or if it fails). Mirrors server/menuConfig.js defaults.
const defaultMenuConfig = {
  categories: [
    { id: 'clothing', label: 'Kids Clothing', isActive: true },
    { id: 'shoes', label: 'Footwear & Shoes', isActive: true },
    { id: 'toys', label: 'Toys & Games', isActive: true },
    { id: 'accessories', label: 'Bags & Accessories', isActive: true }
  ],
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

const MenuContext = createContext();

export function MenuProvider({ children }) {
  const [config, setConfig] = useState(defaultMenuConfig);

  const refreshMenu = useCallback(() => {
    return fetch('/api/menu')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.categories) && Array.isArray(data.menu)) {
          setConfig({ categories: data.categories, menu: data.menu });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshMenu();
  }, [refreshMenu]);

  const value = {
    allCategories: config.categories,
    allMenuItems: config.menu,
    categories: config.categories.filter((c) => c.isActive !== false),
    menuItems: config.menu.filter((m) => m.isActive !== false),
    refreshMenu
  };

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu() {
  return useContext(MenuContext);
}
