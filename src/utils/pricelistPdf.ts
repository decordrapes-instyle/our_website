import { jsPDF } from 'jspdf';

export type PricelistProduct = Record<string, string | number | undefined>;

export interface PricelistCategory {
  products?: Record<string, PricelistProduct>;
  imageUrl?: string;
  lastUpdated?: number;
}

const A4_W = 794;
const A4_H = 1123;
const RETINA_SCALE = 2;
const PAD_X = 48; // ~0.5in print margin matching @page { margin: 0.5in }
const PAD_Y = 48;
const CONTENT_W = A4_W - PAD_X * 2; // 698

const FONT_STACK = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif`;

export const DEFAULT_PRICELIST_TERMS: string[] = [
  'Please add 6 to 10 inches extra to the height for Roller, PVC , Zebra and Monsoon blinds',
  'Taxes, Packing & Forwarding Charges will be additional as applicable',
  'A minimum chargeable area of 11 sq. ft. applies to each blind',
  'Full payment (100%) in advance is required to confirm the order',
  'A motorized item will have 5 years warranty',
];

const PRIORITY_FIELDS = [
  'product name',
  'media',
  'price',
  'simple price',
  'premium price',
  'preimum price',
  'gst',
];

const EXCLUDED_TABLE_KEYS = new Set(['id', 'serial', 'imageurl', 'image']);

// Numeric fields in Firebase /pricelist whose number represents a ₹ rate
const CURRENCY_FIELD_KEYS = new Set(['greenweb', 'with pelmet', 'roller', 'catalogue', 'demo']);

/**
 * Exact full horizontal gradient logo SVG from pricelist reference template (174.17 x 64.81).
 */
export const DECOR_DRAPES_WORDMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="348" height="130" viewBox="0 0 174.17 64.81" fill-rule="evenodd" clip-rule="evenodd">
  <defs>
    <linearGradient id="id0" x1="49.71" x2="49.71" y1="47.77" y2="92.99" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#00a0e4"/>
      <stop offset="1" stop-color="#ffffff"/>
    </linearGradient>
    <linearGradient xlink:href="#id0" id="id1" x1="43.92" x2="43.92" y1="12.74" y2="92.72" gradientUnits="userSpaceOnUse"/>
    <linearGradient id="id2" x1="-15.54" x2="65.26" y1="33.03" y2="33.03" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fcf290"/>
      <stop offset=".027" stop-color="#f6d665"/>
      <stop offset=".059" stop-color="#efb939"/>
      <stop offset=".169" stop-color="#d9a133"/>
      <stop offset=".49" stop-color="#c3892c"/>
      <stop offset=".694" stop-color="#e1a934"/>
      <stop offset=".851" stop-color="#ffca3d"/>
      <stop offset="1" stop-color="#dabf7f"/>
    </linearGradient>
    <linearGradient xlink:href="#id0" id="id3" x1="141.62" x2="141.62" y1="35.62" y2="105.7" gradientUnits="userSpaceOnUse"/>
    <linearGradient xlink:href="#id2" id="id4" x1="115.42" x2="174.87" y1="62.05" y2="62.05" gradientUnits="userSpaceOnUse"/>
    <linearGradient xlink:href="#id2" id="id5" x1="43.59" x2="166.72" y1="18.8" y2="18.8" gradientUnits="userSpaceOnUse"/>
  </defs>
  <g>
    <path d="M75.05 7.76c1.61 0 3.06.31 4.36.93 1.3.62 2.35 1.44 3.15 2.45.8 1.02 1.41 2.17 1.85 3.47a12.464 12.464 0 0 1 0 7.94c-.44 1.3-1.05 2.45-1.85 3.46-.8 1.02-1.85 1.84-3.15 2.46-1.3.62-2.75.93-4.36.93h-7.78c.74-.14 1.24-.46 1.51-.94.27-.48.41-1.13.41-1.94V10.64c0-.81-.13-1.46-.41-1.94-.27-.49-.77-.8-1.51-.94h7.78zm0 20.99c1.13.01 2.14-.35 3.02-1.09.89-.74 1.56-1.7 2.02-2.89.46-1.2.8-2.52 1.02-3.96.22-1.44.22-2.89 0-4.35a19.69 19.69 0 0 0-1.01-3.97c-.45-1.2-1.13-2.18-2.02-2.93-.89-.76-1.9-1.14-3.03-1.15h-2.21v20.34h2.21zm11.63.65c1.27-.24 1.91-1.32 1.91-3.23V10.98c0-1.91-.64-2.99-1.91-3.23h14.75l.72 2.72v2.72c-.16-1.44-.7-2.6-1.64-3.48-.94-.87-2.11-1.31-3.5-1.31h-4.76v9.84h2.4c.67 0 1.22-.05 1.67-.14.44-.09.85-.25 1.23-.5.37-.24.67-.59.88-1.04.22-.46.37-1.04.47-1.73v7.47c-.18-1.34-.59-2.24-1.25-2.7-.65-.46-1.66-.69-3-.69h-2.4v9.83h4.76c1.39 0 2.55-.44 3.5-1.32.94-.88 1.49-2.04 1.65-3.48v2.73l-.72 2.72H86.69zm27.78.33c-1.3 0-2.49-.2-3.59-.62-1.1-.42-2.04-.98-2.81-1.7-.78-.72-1.43-1.55-1.98-2.5-.54-.95-.95-1.96-1.21-3.03-.26-1.07-.39-2.17-.39-3.31 0-1.13.13-2.23.39-3.31.26-1.07.67-2.08 1.21-3.03.55-.95 1.2-1.78 1.98-2.5.77-.71 1.71-1.28 2.81-1.7 1.1-.41 2.3-.62 3.59-.62.63 0 1.12 0 1.48.02.36.02.87.07 1.51.17.65.11 1.33.26 2.04.46v5.46c-.13-.96-.41-1.85-.85-2.67a5.956 5.956 0 0 0-1.75-2.01c-.74-.52-1.55-.79-2.44-.79-.8 0-1.54.21-2.22.62-.69.41-1.26.97-1.74 1.66s-.89 1.49-1.22 2.39c-.34.91-.59 1.85-.75 2.84-.16.99-.24 1.98-.24 2.98 0 1.4.19 2.7.56 3.92.37 1.22.86 2.25 1.48 3.1.62.85 1.35 1.56 2.19 2.09.83.54 1.7.87 2.6 1 .89.13 1.83.02 2.79-.31.97-.33 1.87-.9 2.72-1.7-.49.96-1.31 1.71-2.46 2.24-1.15.54-2.39.8-3.7.8zm12.8-21.36c1.3-.63 2.76-.95 4.36-.95 1.61 0 3.06.31 4.36.95 1.3.64 2.35 1.48 3.15 2.54.8 1.05 1.41 2.24 1.85 3.57.44 1.33.65 2.7.65 4.09 0 1.4-.22 2.76-.65 4.09-.43 1.33-1.05 2.53-1.85 3.58-.8 1.05-1.85 1.89-3.15 2.53-1.3.64-2.75.95-4.36.95-1.6 0-3.06-.31-4.36-.95-1.31-.63-2.35-1.48-3.16-2.53-.8-1.06-1.41-2.25-1.85-3.58-.44-1.33-.65-2.69-.65-4.09 0-1.39.22-2.76.65-4.09.43-1.33 1.05-2.52 1.85-3.57.8-1.05 1.85-1.89 3.16-2.54zm1.33 19.53c.88.78 1.9 1.16 3.02 1.16 1.13 0 2.15-.39 3.04-1.15.89-.77 1.57-1.77 2.03-3 .45-1.24.8-2.6 1.01-4.09.22-1.5.22-2.99 0-4.48-.22-1.49-.56-2.85-1.01-4.09-.46-1.24-1.14-2.25-2.03-3.02-.89-.77-1.9-1.16-3.04-1.16-1.13 0-2.14.38-3.02 1.15-.89.77-1.56 1.76-2.02 3-.46 1.23-.79 2.6-1.01 4.09-.22 1.5-.22 2.98 0 4.48.22 1.49.55 2.85 1.01 4.09.46 1.24 1.13 2.24 2.02 3.02zm26.58-7.89c.59.33 1.15.76 1.67 1.3.52.53.96 1.09 1.33 1.65.37.56.73 1.16 1.09 1.78.36.62.72 1.2 1.11 1.75.38.55.79 1.04 1.23 1.48.44.44.98.79 1.6 1.05.63.26 1.31.39 2.07.39-4.52.73-7.31.22-8.37-1.52-.28-.41-.65-1.02-1.12-1.82-.47-.8-.89-1.47-1.23-2.01-.34-.55-.73-1.11-1.16-1.7-.43-.59-.85-1.04-1.25-1.35-.41-.3-.79-.46-1.17-.46h-2.11v5.62c0 1.91.63 2.98 1.9 3.23h-7.48c1.27-.24 1.91-1.32 1.91-3.23V10.98c0-1.91-.64-2.99-1.91-3.23h8.3c1.16 0 2.22.15 3.18.44.96.3 1.76.69 2.38 1.17.63.49 1.14 1.05 1.54 1.69.41.64.67 1.31.79 2 .13.69.13 1.4 0 2.11-.12.71-.36 1.38-.72 2-.36.62-.85 1.19-1.46 1.69-.62.5-1.33.89-2.12 1.16zm-3.59-.12c.66 0 1.25-.17 1.8-.49a4 4 0 0 0 1.32-1.3c.33-.54.6-1.15.79-1.84.19-.69.28-1.39.29-2.11.01-.72-.08-1.42-.26-2.11s-.43-1.3-.77-1.84c-.33-.54-.77-.98-1.32-1.31-.54-.33-1.16-.5-1.85-.5h-2.72v11.49h2.72z" fill="url(#id5)" fill-rule="nonzero"/>
    <path d="M75.05 34.61c1.61 0 3.06.31 4.36.94 1.3.62 2.35 1.44 3.15 2.45.8 1.01 1.41 2.17 1.85 3.46.43 1.3.65 2.61.65 3.97 0 1.36-.22 2.68-.65 3.97-.44 1.3-1.05 2.45-1.85 3.46-.8 1.01-1.85 1.83-3.15 2.46-1.3.62-2.75.93-4.36.93h-7.78c.74-.14 1.24-.45 1.51-.94.27-.48.41-1.13.41-1.94V37.49c0-.81-.13-1.45-.41-1.94-.27-.48-.77-.8-1.51-.94h7.78zm0 21c1.13.01 2.14-.35 3.02-1.09.89-.74 1.56-1.7 2.02-2.89.46-1.2.8-2.52 1.02-3.96.22-1.44.22-2.89 0-4.35-.22-1.45-.56-2.78-1.01-3.97-.45-1.2-1.13-2.18-2.02-2.93-.89-.76-1.9-1.15-3.03-1.15h-2.21v20.34h2.21zm34.38-5.11c-.13.39-.22.73-.27 1.01-.06.29-.06.56-.03.83.03.28.15.5.34.67.2.17.48.3.85.36h-4.58c1.37-.26 2.36-1.22 2.95-2.87l5.88-16.22c.76 2.08 1.74 4.78 2.95 8.11 1.2 3.33 2.19 6.03 2.95 8.11.29.79.67 1.43 1.13 1.93.46.49 1.07.81 1.82.95h-7.79c.31-.06.56-.15.75-.27.19-.12.32-.26.41-.42.07-.16.11-.36.1-.6-.01-.24-.05-.48-.1-.71-.06-.23-.16-.52-.28-.86-.08-.24-.2-.57-.35-.96-.15-.4-.24-.63-.26-.71h-5.88c-.07.21-.27.77-.59 1.66zm3.56-9.91c-.7 1.92-1.6 4.45-2.72 7.59h5.41c-.98-2.8-1.87-5.33-2.69-7.59zm.73 13.21c.11.85.4 1.61.88 2.28.74.31 1.7.54 2.85.7-1.09.13-2.04.36-2.85.69a4.9 4.9 0 0 0-.88 2.26c-.11-.84-.41-1.59-.88-2.26-.81-.33-1.76-.56-2.85-.69 1.15-.16 2.1-.39 2.85-.7.48-.67.77-1.43.88-2.28zm-15.66-6.71c.68.33 1.37.82 2.06 1.47.7.65 1.27 1.26 1.71 1.82.44.56 1.03 1.33 1.76 2.31.57.78 1.01 1.37 1.32 1.77.3.4.76.95 1.37 1.65.61.7 1.13 1.23 1.57 1.58.44.36 1.01.78 1.72 1.27.71.5 1.39.84 2.03 1.02.64.19 1.41.36 2.31.52.9.16 1.81.19 2.74.08.92-.11 1.96-.31 3.13-.62 1.16-.3 2.38-.72 3.65-1.26-7.03 3.78-12.78 4.32-17.27 1.63-1.91-1.14-3.74-2.99-5.5-5.55-.31-.45-1.09-1.67-2.33-3.65-.99-1.6-1.78-2.64-2.38-3.14-.48-.39-.94-.59-1.39-.61h-2.32V53c0 1.91.64 2.99 1.92 3.23h-7.48c1.27-.24 1.91-1.32 1.91-3.23V37.81c0-1.91-.64-2.98-1.91-3.23h8.29c1.16 0 2.22.15 3.18.45.96.3 1.76.69 2.39 1.19.64.49 1.15 1.06 1.56 1.72.4.65.66 1.33.77 2.04.11.71.1 1.42-.05 2.15-.14.72-.41 1.4-.79 2.03-.39.64-.93 1.2-1.61 1.72s-1.47.91-2.36 1.19zm-3.09-.34c.66 0 1.25-.17 1.8-.49.54-.33.98-.76 1.31-1.3.33-.54.59-1.15.78-1.84.19-.69.28-1.39.3-2.1.01-.72-.07-1.43-.25-2.11-.18-.69-.43-1.3-.77-1.84-.33-.54-.77-.98-1.32-1.3-.54-.33-1.16-.5-1.85-.5h-2.73v11.49h2.73zm36.9-12.14c1.31 0 2.49.19 3.54.56 1.06.37 1.9.85 2.54 1.45a6.09 6.09 0 0 1 1.45 2.05c.33.76.49 1.55.48 2.35-.02.8-.2 1.57-.56 2.35-.36.77-.86 1.45-1.5 2.04-.64.6-1.48 1.08-2.51 1.45-1.03.37-2.18.56-3.44.56h-2.73v5.62c0 1.91.64 2.99 1.91 3.23h-7.48c1.27-.24 1.91-1.32 1.91-3.23V37.85c0-1.91-.64-2.98-1.91-3.23h8.3zm0 12.14c.69 0 1.3-.17 1.85-.49.55-.33 1-.76 1.33-1.3.33-.54.59-1.15.77-1.84.19-.69.27-1.39.27-2.1 0-.72-.1-1.43-.29-2.11-.19-.69-.45-1.3-.79-1.84s-.78-.98-1.33-1.3c-.54-.33-1.15-.5-1.81-.5h-2.73v11.49h2.73zm9.18 9.5c1.27-.24 1.91-1.32 1.91-3.23V37.83c0-1.91-.64-2.98-1.91-3.23h14.75l.71 2.72v2.73c-.15-1.44-.7-2.61-1.64-3.48-.94-.87-2.11-1.31-3.5-1.31h-4.76v9.84H149c.67 0 1.23-.05 1.67-.14.44-.09.85-.26 1.22-.5s.67-.59.89-1.04c.22-.46.37-1.04.46-1.73v7.47c-.17-1.35-.59-2.25-1.24-2.71-.65-.46-1.66-.69-3-.69h-2.39v9.83h4.76c1.39 0 2.55-.44 3.5-1.32.94-.88 1.49-2.04 1.65-3.49v2.73l-.71 2.72h-14.75zm29.7-4.15c0-.58-.14-1.14-.4-1.67s-.61-.99-1.06-1.41c-.44-.42-.96-.82-1.54-1.21-.58-.39-1.19-.76-1.84-1.13-.64-.36-1.28-.73-1.93-1.11-.64-.37-1.25-.78-1.83-1.21-.58-.44-1.1-.89-1.55-1.37-.45-.47-.81-1.02-1.07-1.64-.27-.63-.41-1.29-.41-2-.01-.97.31-1.85.98-2.65.67-.8 1.51-1.41 2.54-1.82 1.02-.42 2.09-.62 3.19-.62 2.64 0 4.77.43 6.4 1.29v4.49c-.39-1.46-1.22-2.69-2.46-3.66-1.25-.98-2.56-1.46-3.94-1.46-1.02 0-1.84.27-2.46.81-.62.54-.93 1.38-.93 2.52 0 .57.22 1.12.65 1.65.43.54.99 1.03 1.68 1.48.69.45 1.46.91 2.29 1.38.83.47 1.67.97 2.5 1.52.83.54 1.59 1.11 2.29 1.7.69.6 1.25 1.3 1.68 2.11.43.81.65 1.68.65 2.6 0 .8-.17 1.54-.51 2.23-.34.7-.84 1.31-1.5 1.87-.66.55-1.52.98-2.6 1.3-1.07.32-2.3.48-3.68.48-2.68-.08-4.93-.76-6.76-2.03l.08-5.17c.33 1.61 1.24 3.04 2.74 4.27 1.33 1.09 2.75 1.76 4.26 2.02 1.56.25 2.76-.04 3.57-.87.63-.64.95-1.54.96-2.72z" fill="url(#id3)" fill-rule="nonzero"/>
    <path d="M126.85 64.73c.32-.06.48-.33.48-.81v-3.84c0-.48-.16-.75-.48-.81h1.89c-.32.06-.48.33-.48.81v3.84c0 .48.16.75.48.81h-1.89zm5.11 0c.19-.04.31-.11.38-.24.07-.12.1-.28.1-.49v-4.01c0-.2-.04-.37-.1-.49-.07-.12-.2-.2-.38-.24h1.32l2.92 4.8v-4.07c0-.2-.03-.37-.1-.49s-.19-.2-.38-.24h1.13c-.19.04-.31.12-.38.24s-.1.28-.1.49v4.74h-.84l-2.92-4.79c-.01.39-.02.82-.02 1.28 0 .46 0 .97.01 1.52 0 .56.01.98.01 1.26 0 .2.03.37.1.49.06.13.19.2.38.24h-1.13zm11.11-1.05c0-.15-.04-.29-.1-.42-.06-.13-.15-.25-.27-.35a2.5 2.5 0 0 0-.39-.3c-.15-.1-.3-.19-.46-.29-.16-.09-.32-.19-.48-.28-.17-.09-.32-.2-.46-.31-.15-.11-.28-.22-.39-.34-.11-.12-.2-.26-.27-.41-.07-.16-.1-.33-.11-.5 0-.24.08-.47.25-.67.17-.2.38-.36.64-.46.26-.11.53-.16.81-.16.67 0 1.2.11 1.61.33v1.13c-.1-.37-.31-.68-.62-.92-.31-.25-.65-.37-.99-.37-.26 0-.46.07-.62.2-.16.14-.24.35-.24.64 0 .14.06.28.17.42.11.13.25.26.42.37.18.11.37.23.58.35.21.12.42.24.63.38.21.14.4.28.57.43.18.15.32.33.43.53.11.2.17.43.17.66 0 .2-.04.39-.13.56-.09.18-.21.33-.38.47-.17.14-.38.25-.65.33-.27.08-.58.12-.93.12-.68-.02-1.25-.19-1.71-.51l.02-1.31c.08.41.31.77.69 1.08.33.28.69.45 1.07.51.4.06.7-.01.91-.22.16-.16.24-.39.24-.69zm5.23-4.25c-.35 0-.64.11-.88.33-.24.22-.37.52-.41.88v-.69l.18-.69h4.73l.18.69v.69c-.04-.36-.18-.66-.41-.88-.24-.22-.53-.33-.88-.33h-.79v4.49c0 .48.16.75.48.81h-1.89c.32-.06.48-.33.48-.81v-4.49h-.78zm7.59.56c-.26-.41-.57-.66-.93-.73h2.05l-.11.03c-.03.01-.05.02-.07.04-.02.02-.03.03-.04.05-.02.02-.02.04-.02.06v.07c0 .02.01.05.02.08.02.04.03.07.04.09.01.02.02.06.05.1.02.04.04.07.05.1.02.03.04.06.06.11l1.07 1.72 1.07-1.72c.03-.04.05-.08.06-.11.01-.03.03-.06.05-.1.02-.04.04-.07.05-.1.01-.02.02-.05.04-.09.02-.04.02-.06.02-.08v-.07c0-.02-.01-.05-.02-.06-.01-.02-.03-.03-.04-.05a.161.161 0 0 0-.07-.04c-.03-.01-.07-.02-.11-.03h1.15c-.36.07-.67.31-.93.73l-1.17 1.88v2.05c0 .48.16.75.48.81h-1.89c.32-.06.48-.33.48-.81v-1.78c-.3-.48-.75-1.2-1.34-2.15zm7.32 4.74c.32-.06.48-.33.48-.81v-3.84c0-.48-.16-.75-.48-.81h1.89c-.32.06-.48.33-.48.81v4.49h1.2c.35 0 .65-.11.89-.33.24-.22.37-.51.41-.88v.69l-.18.69h-3.72zm7.04 0c.32-.06.48-.33.48-.81v-3.84c0-.48-.16-.75-.48-.81h3.72l.18.69v.69c-.04-.36-.17-.66-.41-.88-.24-.22-.53-.33-.89-.33h-1.2v2.48h.61c.17 0 .31-.01.42-.04a.71.71 0 0 0 .31-.13c.09-.06.17-.15.22-.26.06-.11.09-.26.12-.43v1.89c-.04-.34-.15-.57-.31-.69-.16-.11-.42-.17-.76-.17h-.61v2.48h1.2c.35 0 .65-.11.89-.33.24-.22.37-.51.41-.88v.69l-.18.69h-3.72z" fill="url(#id4)" fill-rule="nonzero"/>
    <path d="M5.17 32.05c-.02-6.68 1.03-12.88 3.52-18.04 2-4.16 3.56-6.36 6.54-9.52 1.07-1.13 1.91-1.64 2.57-2.75C12.79 3.31 7 9.72 4.59 13.76.88 19.98.05 25.5.03 34.3L0 64.79h16.14l-.01-23.75c-.01-7.87-1-17.25 2.41-23.91 2.26-4.41 5.11-7.2 9.56-9.42 10.96-5.47 22.13.07 26.83 6.74 6.7 9.51 4.76 20.59-2.22 27.52-9.76 9.69-19.59 5.2-30.7 6.69-.28.41-.15.07-.32.77-.16.66-.02-.1-.09.59l.11 4.09c14.68-.23 24.87 1.38 34.49-7.69 4.42-4.17 8.11-10.59 8.12-19.5.04-24.64-30.84-36.47-47.15-17.61-4.65 5.37-6.46 11.7-6.45 21.15l.06 28.98H5.24l-.05-27.37z" fill="url(#id2)"/>
    <path d="M21.94 19.8c14.16-8.97 25.92.94 26.16 12.24.11 5.02-2.13 7.81-4.01 10.83 4.29-2.42 8.26-5.14 9.26-11.18 1.05-6.31-2.54-11.8-5.37-14.79-7.68-8.16-21.56-7.87-26.04 2.89z" fill="url(#id1)"/>
    <path d="M21.6 64.8c9.92-.06 18.15.58 26.03-3.2 5.59-2.69 12.67-9.28 14.39-14.69-3.18 3.29-2.61 3.23-6.9 6.45-9.3 6.98-21.66 6.23-33.51 5.98v5.46z" fill="url(#id0)"/>
    <path d="M163.87 7.65h-.67V2.94h-1.66v-.59h3.97v.59h-1.64z" fill="#64748b"/>
    <path d="m168.65 7.65-1.74-4.64h-.03c.01.09.02.22.03.38.01.15.01.32.02.5s.01.36.01.55v3.21h-.61v-5.3h.98l1.63 4.34h.03l1.66-4.34h.98v5.3h-.66V4.39c0-.17 0-.35.01-.52.01-.17.02-.33.02-.48.01-.15.02-.28.02-.39h-.03l-1.76 4.64h-.55z" fill="#64748b"/>
  </g>
</svg>`;

export function extractPricelistColumns(products: PricelistProduct[]): string[] {
  const nonEmptyKeys = new Set<string>();
  for (const product of products) {
    Object.entries(product || {}).forEach(([key, value]) => {
      if (EXCLUDED_TABLE_KEYS.has(key.toLowerCase())) return;
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        nonEmptyKeys.add(key);
      }
    });
  }

  // Fallback to all defined keys if every field in a category is currently blank
  if (nonEmptyKeys.size === 0) {
    for (const product of products) {
      Object.keys(product || {}).forEach((key) => {
        if (!EXCLUDED_TABLE_KEYS.has(key.toLowerCase())) nonEmptyKeys.add(key);
      });
    }
  }

  return Array.from(nonEmptyKeys).sort((a, b) => {
    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    const aIdx = PRIORITY_FIELDS.indexOf(aLower);
    const bIdx = PRIORITY_FIELDS.indexOf(bLower);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function formatPricelistFieldName(fieldName: string): string {
  const lower = fieldName.toLowerCase().trim();
  if (lower === 'product name') return 'Product';
  if (lower === 'simple price') return 'Price';
  if (lower === 'preimum price' || lower === 'premium price') return 'Premium';
  if (lower === 'with pelmet') return 'With Pelmet';
  if (lower === 'regular print') return 'Regular Print';
  if (lower === 'uv print') return 'UV Print';
  if (lower === 'gst') return 'GST';
  return fieldName.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatPricelistGst(value: unknown): string {
  if (value === undefined || value === null || value === '' || value === 0) return '-';
  const num = typeof value === 'number' ? value : parseFloat(String(value).replace('%', ''));
  if (Number.isNaN(num)) return String(value);
  if (num === 0) return '-';
  const percent = num > 0 && num <= 1 ? num * 100 : num;
  const rounded = Math.round(percent * 100) / 100;
  return `${rounded}%`;
}

export function formatPricelistFieldValue(fieldName: string, value: unknown): string {
  if (value === undefined || value === null || value === '') return '-';
  const lower = fieldName.toLowerCase().trim();

  if (lower === 'gst') {
    return formatPricelistGst(value);
  }

  if (lower.includes('price') || lower.includes('rate') || lower === 'cost' || CURRENCY_FIELD_KEYS.has(lower)) {
    if (typeof value === 'string' && value.includes('₹')) {
      return value.replace(/\s+/g, ' ').trim();
    }
    const num = typeof value === 'number' ? value : Number(String(value).replace(/[₹,\s]/g, ''));
    if (Number.isFinite(num)) {
      if (num === 0) return '-';
      return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    }
  }

  if (value === 0) return '-';
  return String(value);
}

function formatFullDate(ts?: number): string {
  if (!ts) return '';
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function loadWordmarkLogo(): Promise<HTMLImageElement | null> {
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DECOR_DRAPES_WORDMARK_SVG)}`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => {
      const fallback = new Image();
      fallback.onload = () => resolve(fallback.naturalWidth > 0 ? fallback : null);
      fallback.onerror = () => resolve(null);
      fallback.src = '/logos/instyle-emblem.png';
    };
    img.src = svgUrl;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return ['-'];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          let last = lines[maxLines - 1];
          while (last.length > 2 && ctx.measureText(`${last}...`).width > maxWidth) {
            last = last.slice(0, -1);
          }
          lines[maxLines - 1] = `${last.trimEnd()}...`;
          return lines;
        }
      }
      if (ctx.measureText(word).width > maxWidth) {
        let partial = word;
        while (partial.length > 1 && ctx.measureText(`${partial}...`).width > maxWidth) {
          partial = partial.slice(0, -1);
        }
        current = `${partial}...`;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

interface TableColumnSpec {
  key: string;
  label: string;
  width: number;
}

function buildColumnSpecs(
  ctx: CanvasRenderingContext2D,
  rawCols: string[],
  products: PricelistProduct[]
): TableColumnSpec[] {
  const cols = ['serial', ...rawCols];
  const weights: number[] = cols.map((key) => {
    const lower = key.toLowerCase();
    if (lower === 'serial') return 0.7;
    if (lower === 'product name' || lower === 'media') return 2.45;
    if (lower === 'gst') return 0.75;
    if (lower.includes('price') || lower.includes('rate') || CURRENCY_FIELD_KEYS.has(lower)) return 1.1;
    return 1.25;
  });

  ctx.save();
  ctx.font = `400 12px ${FONT_STACK}`;
  cols.forEach((key, idx) => {
    if (key === 'serial') return;
    let maxW = ctx.measureText(formatPricelistFieldName(key)).width;
    for (let i = 0; i < Math.min(products.length, 32); i++) {
      const val = formatPricelistFieldValue(key, products[i]?.[key]);
      maxW = Math.max(maxW, ctx.measureText(val).width);
    }
    if (maxW > 135) weights[idx] = Math.max(weights[idx], 2.25);
  });
  ctx.restore();

  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  return cols.map((key, idx) => ({
    key,
    label: key.toLowerCase() === 'serial' ? 'Serial' : formatPricelistFieldName(key),
    width: (weights[idx] / totalWeight) * CONTENT_W,
  }));
}

interface MeasuredRow {
  row: PricelistProduct;
  linesPerCol: string[][];
  height: number;
}

interface PagePlan {
  categoryName: string;
  lastUpdated?: number;
  columns: TableColumnSpec[];
  rows: MeasuredRow[];
  includeTerms: boolean;
  termsOnlyPage?: boolean;
}

const HEADER_END_Y = 148;
const TABLE_START_Y = 168;
const TABLE_HEAD_H = 40;

function measureTermsBlockHeight(ctx: CanvasRenderingContext2D, terms: string[]): number {
  if (!terms.length) return 0;
  ctx.save();
  ctx.font = `400 10.5px ${FONT_STACK}`;
  let listH = 0;
  for (const term of terms) {
    const lines = wrapText(ctx, term, CONTENT_W - 20, 3);
    listH += lines.length * 14.5 + 4;
  }
  ctx.restore();
  return 24 + 16 + 24 + listH;
}

function paginateCategory(
  ctx: CanvasRenderingContext2D,
  categoryName: string,
  category: PricelistCategory,
  terms: string[]
): PagePlan[] {
  const products = Object.values(category.products || {}).sort(
    (a, b) => (Number(a.serial) || 0) - (Number(b.serial) || 0)
  );
  const rawCols = extractPricelistColumns(products);
  const columns = buildColumnSpecs(ctx, rawCols, products);

  const maxBottomY = A4_H - PAD_Y - 12;

  ctx.save();
  ctx.font = `400 11.5px ${FONT_STACK}`;
  const measuredRows: MeasuredRow[] = products.map((row) => {
    let maxLines = 1;
    const linesPerCol = columns.map((col) => {
      const val =
        col.key === 'serial'
          ? String(row.serial ?? '-')
          : formatPricelistFieldValue(col.key, row[col.key]);
      const lines = wrapText(ctx, val, Math.max(26, col.width - 22), 2);
      if (lines.length > maxLines) maxLines = lines.length;
      return lines;
    });
    const height = maxLines > 1 ? 50 : 39;
    return { row, linesPerCol, height };
  });
  ctx.restore();

  const termsH = measureTermsBlockHeight(ctx, terms);
  const plans: PagePlan[] = [];

  // Match HTML rule: target <= 15-18 clean rows per page AND obey vertical space safely
  const targetMaxRows = products.length > 15 ? 18 : 15;
  let cursorY = TABLE_START_Y + TABLE_HEAD_H;
  let currentRows: MeasuredRow[] = [];

  for (const r of measuredRows) {
    if (
      (cursorY + r.height > maxBottomY || currentRows.length >= targetMaxRows) &&
      currentRows.length > 0
    ) {
      plans.push({
        categoryName,
        lastUpdated: category.lastUpdated,
        columns,
        rows: currentRows,
        includeTerms: false,
      });
      currentRows = [];
      cursorY = TABLE_START_Y + TABLE_HEAD_H;
    }
    currentRows.push(r);
    cursorY += r.height;
  }

  if (measuredRows.length === 0) {
    plans.push({
      categoryName,
      lastUpdated: category.lastUpdated,
      columns,
      rows: [],
      includeTerms: terms.length > 0,
    });
    return plans;
  }

  if (termsH > 0 && cursorY + termsH > maxBottomY) {
    plans.push({
      categoryName,
      lastUpdated: category.lastUpdated,
      columns,
      rows: currentRows,
      includeTerms: false,
    });
    plans.push({
      categoryName,
      lastUpdated: category.lastUpdated,
      columns,
      rows: [],
      includeTerms: true,
      termsOnlyPage: true,
    });
  } else {
    plans.push({
      categoryName,
      lastUpdated: category.lastUpdated,
      columns,
      rows: currentRows,
      includeTerms: terms.length > 0,
    });
  }

  return plans;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draws the exact .pdf-header from pricelist reference template:
 * Left: tall gradient Decor Drapes Instyle logo (clicks -> decordrapesinstyle.com)
 * Right: 20px Category Price List heading, Last updated date, Mission Road address & contact
 */
function drawReferencePdfHeader(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  plan: PagePlan
): { logoLink: { x: number; y: number; w: number; h: number } } {
  const logoH = 74;
  let logoW = 198;
  if (logo) {
    const scale = logoH / logo.naturalHeight;
    logoW = Math.round(logo.naturalWidth * scale);
    ctx.drawImage(logo, PAD_X, PAD_Y + 2, logoW, logoH);
  } else {
    ctx.save();
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillStyle = '#1e293b';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('Decor Drapes Instyle', PAD_X, PAD_Y + 12);
    ctx.restore();
  }

  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'right';

  // .pdf-category: 20px bold #1e293b
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillStyle = '#1e293b';
  ctx.fillText(`${plan.categoryName} Price List`, A4_W - PAD_X, PAD_Y);

  // .pdf-date: 12px #64748b
  let ry = PAD_Y + 27;
  const dateText = formatFullDate(plan.lastUpdated);
  if (dateText) {
    ctx.font = `400 12px ${FONT_STACK}`;
    ctx.fillStyle = '#64748b';
    ctx.fillText(`Last updated: ${dateText}`, A4_W - PAD_X, ry);
    ry += 20;
  }

  // .pdf-address: 10px #64748b
  ctx.font = `400 10px ${FONT_STACK}`;
  ctx.fillStyle = '#64748b';
  ctx.fillText('Basement Floor, 76, Canera Bank, Mission Road', A4_W - PAD_X, ry);
  ctx.fillText('Bangalore, Karnataka - 560027', A4_W - PAD_X, ry + 13);
  ctx.fillText('+91 9738101408 • contact@decordrapesinstyle.com', A4_W - PAD_X, ry + 26);

  // .pdf-header border-bottom: 1px solid #e2e8f0
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, HEADER_END_Y);
  ctx.lineTo(A4_W - PAD_X, HEADER_END_Y);
  ctx.stroke();
  ctx.restore();

  return { logoLink: { x: PAD_X, y: PAD_Y + 2, w: logoW, h: logoH } };
}

function renderPlanPage(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  plan: PagePlan,
  terms: string[]
): { logoLink: { x: number; y: number; w: number; h: number } } {
  ctx.setTransform(RETINA_SCALE, 0, 0, RETINA_SCALE, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_W, A4_H);

  const { logoLink } = drawReferencePdfHeader(ctx, logo, plan);

  let curY = TABLE_START_Y;

  if (!plan.termsOnlyPage) {
    const rowsTotalH = plan.rows.length > 0
      ? plan.rows.reduce((sum, r) => sum + r.height, 0)
      : 68;
    const tableTotalH = TABLE_HEAD_H + rowsTotalH;

    // .pdf-table outer card shadow + rounded 8px clip matching reference CSS
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    drawRoundedRectPath(ctx, PAD_X, curY, CONTENT_W, tableTotalH, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, PAD_X, curY, CONTENT_W, tableTotalH, 8);
    ctx.clip();

    // .pdf-table th background #f1f5f9, text #475569, left aligned
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(PAD_X, curY, CONTENT_W, TABLE_HEAD_H);

    ctx.font = `600 ${plan.columns.length > 6 ? 10.5 : 11.5}px ${FONT_STACK}`;
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    let cx = PAD_X;
    for (const col of plan.columns) {
      const thText = wrapText(ctx, col.label, Math.max(24, col.width - 22), 1)[0] || col.label;
      ctx.fillText(thText, cx + 11, curY + TABLE_HEAD_H / 2);
      cx += col.width;
    }

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, curY + TABLE_HEAD_H);
    ctx.lineTo(A4_W - PAD_X, curY + TABLE_HEAD_H);
    ctx.stroke();

    curY += TABLE_HEAD_H;

    if (plan.rows.length === 0) {
      ctx.font = `400 12px ${FONT_STACK}`;
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No items published in this category.', PAD_X + CONTENT_W / 2, curY + 34);
      curY += 68;
    } else {
      for (let ri = 0; ri < plan.rows.length; ri++) {
        const r = plan.rows[ri];
        ctx.font = `400 11.5px ${FONT_STACK}`;
        ctx.fillStyle = '#2d3748';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        let colX = PAD_X;
        r.linesPerCol.forEach((lines, colIdx) => {
          const totalTextH = lines.length * 15;
          const topPad = Math.max(10, (r.height - totalTextH) / 2);
          lines.forEach((line, li) => {
            ctx.fillText(line, colX + 11, curY + topPad + li * 15);
          });
          colX += plan.columns[colIdx].width;
        });

        if (ri < plan.rows.length - 1) {
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(PAD_X, curY + r.height);
          ctx.lineTo(A4_W - PAD_X, curY + r.height);
          ctx.stroke();
        }
        curY += r.height;
      }
    }

    ctx.restore();

    // Subtle crisp border framing the rounded table card
    ctx.save();
    drawRoundedRectPath(ctx, PAD_X, TABLE_START_Y, CONTENT_W, tableTotalH, 8);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // .pdf-terms: border-top 1px solid #e2e8f0, Terms & Conditions 14px bold #1e293b, 10px bullets
  if (plan.includeTerms && terms.length > 0) {
    curY += 24;
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, curY);
    ctx.lineTo(A4_W - PAD_X, curY);
    ctx.stroke();

    curY += 16;
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Terms & Conditions', PAD_X, curY);
    curY += 24;

    ctx.font = `400 10.5px ${FONT_STACK}`;
    ctx.fillStyle = '#334155';
    for (const term of terms) {
      const wrapped = wrapText(ctx, term, CONTENT_W - 20, 3);
      ctx.fillText('•', PAD_X + 4, curY);
      wrapped.forEach((line, li) => {
        ctx.fillText(line, PAD_X + 16, curY + li * 14.5);
      });
      curY += wrapped.length * 14.5 + 4;
    }
    ctx.restore();
  }

  return { logoLink };
}

function canvasToJpegBytes(canvas: HTMLCanvasElement): Promise<Uint8Array | string> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            blob
              .arrayBuffer()
              .then((buf) => resolve(new Uint8Array(buf)))
              .catch(() => resolve(canvas.toDataURL('image/jpeg', 0.9)));
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.9));
          }
        },
        'image/jpeg',
        0.9
      );
    } else {
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    }
  });
}

function sanitizeFilenameSegment(input: string): string {
  const words = (input || '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean);
  if (!words.length) return 'PriceList';
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

async function renderAndDownloadPlans(
  entries: [string, PricelistCategory][],
  terms: string[],
  filename: string
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W * RETINA_SCALE;
  canvas.height = A4_H * RETINA_SCALE;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  try {
    const logo = await loadWordmarkLogo();
    const resolvedTerms = terms.length > 0 ? terms : DEFAULT_PRICELIST_TERMS;

    const allPlans: PagePlan[] = [];
    for (const [categoryName, categoryData] of entries) {
      allPlans.push(...paginateCategory(ctx, categoryName, categoryData, resolvedTerms));
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const scaleX = 210 / A4_W;
    const scaleY = 297 / A4_H;

    for (let i = 0; i < allPlans.length; i++) {
      const { logoLink } = renderPlanPage(ctx, logo, allPlans[i], resolvedTerms);
      const imageData = await canvasToJpegBytes(canvas);
      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      pdf.link(
        logoLink.x * scaleX,
        logoLink.y * scaleY,
        logoLink.w * scaleX,
        logoLink.h * scaleY,
        { url: 'https://www.decordrapesinstyle.com' }
      );
    }

    pdf.save(filename);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function exportCategoryPricelistPdf(
  categoryName: string,
  category: PricelistCategory,
  terms: string[] = DEFAULT_PRICELIST_TERMS
): Promise<void> {
  const seg = sanitizeFilenameSegment(categoryName);
  await renderAndDownloadPlans(
    [[categoryName, category]],
    terms,
    `${seg}_PriceList_DecorDrapesInstyle.pdf`
  );
}

export async function exportAllPricelistPdf(
  priceList: Record<string, PricelistCategory>,
  terms: string[] = DEFAULT_PRICELIST_TERMS
): Promise<void> {
  const entries = Object.entries(priceList || {});
  if (!entries.length) {
    throw new Error('No price list categories available to export.');
  }
  await renderAndDownloadPlans(
    entries,
    terms,
    'Complete_PriceList_DecorDrapesInstyle.pdf'
  );
}
