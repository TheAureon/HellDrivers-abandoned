// Is this a phone or tablet? Add ?touch=1 (or ?touch=0) to the URL to force it.
const forced = new URLSearchParams(location.search).get('touch');

export const IS_TOUCH = forced !== null
  ? forced !== '0'
  : (window.matchMedia && matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && 'ontouchstart' in window);
