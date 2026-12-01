import React from 'react';

/**
 * Compact header brand lockup mirroring the navbar header identity:
 * Instyle emblem + name × Bangalore Curtains monogram + affiliate name.
 */
export const SheetHeaderBrand: React.FC = () => (
  <span className="sheet-hd-brand">
    <img
      src="/logos/instyle-emblem.png"
      alt="Decor Drapes Instyle"
      className="sheet-hd-logo"
      decoding="async"
    />
    <span className="sheet-hd-name">Instyle</span>
    <span className="sheet-hd-sep" aria-hidden="true">×</span>
    <img
      src="/logos/bangalore-curtains.png"
      alt="Bangalore Curtains"
      className="sheet-hd-logo"
      decoding="async"
    />
    <span className="sheet-hd-sub">Bangalore Curtains</span>
  </span>
);
