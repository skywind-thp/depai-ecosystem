import React from 'react';
import { Render } from '@puckeditor/core';
import { puckConfig } from './schema';
import type { PuckPageData } from './schema';

export const PuckPageRenderer: React.FC<{ data: PuckPageData }> = ({ data }) => (
  <Render config={puckConfig as never} data={data as never} />
);
