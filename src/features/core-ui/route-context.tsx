import React, { createContext, useContext } from 'react';
import type { Lang, RoutePath } from '../../data/siteData';

type CoreRouteContextValue = { navigate: (route: RoutePath) => void; lang: Lang };
const CoreRouteContext = createContext<CoreRouteContextValue>({
  navigate: (route) => { window.location.hash = route; },
  lang: 'VI',
});

export const CoreRouteProvider: React.FC<CoreRouteContextValue & { children: React.ReactNode }> = ({ navigate, lang, children }) => (
  <CoreRouteContext.Provider value={{ navigate, lang }}>{children}</CoreRouteContext.Provider>
);

export const useCoreRoute = () => useContext(CoreRouteContext);
