import React from 'react';
import { Render } from '@puckeditor/core';
import { puckConfig, PuckPageData } from './schema';

export const PuckPageRenderer: React.FC<{ data: PuckPageData }> = ({ data }) => (
  <Render config={puckConfig} data={data as never} />
);
