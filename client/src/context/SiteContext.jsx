import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const SiteContext = createContext({ customLogo: null, refreshSite: () => {} });

// Site-wide branding managed from Admin → Logo & Branding
export function SiteProvider({ children }) {
  const [customLogo, setCustomLogo] = useState(null);

  const refreshSite = useCallback(() => {
    return fetch('/api/site/logo')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setCustomLogo(data.logo || null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshSite();
  }, [refreshSite]);

  return <SiteContext.Provider value={{ customLogo, refreshSite }}>{children}</SiteContext.Provider>;
}

export function useSite() {
  return useContext(SiteContext);
}
