import React from 'react';
import { Render } from '@puckeditor/core';
import { puckConfig } from './schema';
import type { PuckPageData } from './schema';
import { CoreRouteProvider } from '../../core-ui/route-context';
import type { Lang, RoutePath } from '../../../data/siteData';

export const PuckPageRenderer: React.FC<{
  data: PuckPageData;
  navigate?: (route: RoutePath) => void;
  lang?: Lang;
}> = ({ data, navigate, lang = 'VI' }) => (
  <CoreRouteProvider navigate={navigate || ((route) => { window.location.hash = route; })} lang={lang}>
    <Render config={puckConfig as never} data={data as never} />
  </CoreRouteProvider>
);
