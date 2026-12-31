// Loaded before anything else. In browsers that support Trusted Types, every attempt to turn
// text into HTML comes through here. The map library (Leaflet) does it with the few fixed
// scraps below, for its zoom buttons. Everything else is refused.
(function () {
  'use strict';
  const SCRAPS = ['', '<svg/>', '<span aria-hidden="true">+</span>', '<span aria-hidden="true">&#x2212;</span>', '<span aria-hidden="true">&#215;</span>'];
  if (window.trustedTypes && trustedTypes.createPolicy) {
    trustedTypes.createPolicy('default', { createHTML: (text) => (SCRAPS.includes(String(text)) ? text : null) });
  }
})();
