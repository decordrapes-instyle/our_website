const WINDOW_STUDIO_IMAGES = {
  curtains: '/images/windows/curtains-sheer.jpg',
  zebraRoller: '/images/windows/zebra-roller-blinds.jpg',
  pvcVenetian: '/images/windows/pvc-venetian-blinds.jpg',
  mosquito: '/images/windows/mosquito-mesh.jpg',
  motorised: '/images/windows/motorised-blinds.jpg',
  industrial: '/images/windows/industrial-blinds.jpg',
} as const;

/**
 * Maps any product entry to one of our 6 crisp local studio photography assets
 * based on its category, name, and description.
 */
export function getStudioProductImage(product: {
  category?: string;
  name?: string;
  description?: string;
}): string {
  const haystack = `${product.category || ''} ${product.name || ''} ${
    product.description || ''
  }`.toLowerCase();

  if (/(motoris|motoriz|somfy|dooya|wistar|novo|automat|remote|track drive)/.test(haystack)) {
    return WINDOW_STUDIO_IMAGES.motorised;
  }
  if (/(industr|commerc|office|skylight|atrium|facade|warehouse|auditorium)/.test(haystack)) {
    return WINDOW_STUDIO_IMAGES.industrial;
  }
  if (/(mosquito|mesh|insect|pleated.*net|fly.*screen|sliding.*net|hinged.*door)/.test(haystack)) {
    return WINDOW_STUDIO_IMAGES.mosquito;
  }
  if (/(venetian|pvc|wooden|basswood|slat|wet area|bathroom|kitchen blind|vertical)/.test(haystack)) {
    return WINDOW_STUDIO_IMAGES.pvcVenetian;
  }
  if (/(curtain|drape|sheer|ripple|pinch|eyelet|roman fabric|blackout drape)/.test(haystack)) {
    return WINDOW_STUDIO_IMAGES.curtains;
  }
  if (/(zebra|roller|roman|honeycomb|day.*night|sunscreen|blackout|blind|shade)/.test(haystack)) {
    return WINDOW_STUDIO_IMAGES.zebraRoller;
  }

  return WINDOW_STUDIO_IMAGES.zebraRoller;
}
