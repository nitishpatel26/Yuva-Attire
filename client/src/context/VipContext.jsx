import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Fallback used only until /api/vip/config responds (or if it fails).
// The real values come from the database (Admin → VIP Club Settings).
const defaultVipConfig = {
  price: 1000,
  discountPercentage: 15,
  durationDays: 365,
  durationLabel: '1 Year (365 Days)',
  benefits: []
};

const VipContext = createContext();

// Short label for a duration, e.g. 365 -> "yr", 30 -> "mo", 90 -> "90 days"
const periodFor = (days) => (days === 365 ? 'yr' : days === 30 ? 'mo' : `${days} days`);

export function VipProvider({ children }) {
  const [vipConfig, setVipConfig] = useState(defaultVipConfig);

  const refreshVipConfig = useCallback(() => {
    return fetch('/api/vip/config')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.vipConfig) setVipConfig({ ...defaultVipConfig, ...data.vipConfig });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshVipConfig();
  }, [refreshVipConfig]);

  const price = Number(vipConfig.price) || 0;
  const discountPercentage = Number(vipConfig.discountPercentage) || 0;
  const durationDays = Number(vipConfig.durationDays) || 365;

  const value = {
    vipConfig,
    vipPrice: price,
    vipDiscountPercent: discountPercentage,
    vipDiscountRate: discountPercentage / 100,
    vipDurationDays: durationDays,
    vipDurationLabel: vipConfig.durationLabel || `${durationDays} Days`,
    vipPeriod: periodFor(durationDays),
    vipPriceText: `₹${price.toLocaleString('en-IN')}`,
    refreshVipConfig
  };

  return <VipContext.Provider value={value}>{children}</VipContext.Provider>;
}

export function useVip() {
  return useContext(VipContext);
}
