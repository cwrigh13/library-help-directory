// The map, built on Leaflet (lib/leaflet). Only the background picture comes from another
// website, and only when the library has chosen a map provider that is one.
(function (root) {
  'use strict';
  const App = (root.App = root.App || {});
  const { h } = App;
  const TOWN = [[-0.0375, -0.05], [0.0375, 0.05]]; // the made-up town sits in the open ocean

  // Who gets to see the visitor's internet address, if anyone.
  function mapSource(settings) {
    if (settings.map === 'osm') return { tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', credit: '© OpenStreetMap contributors', link: 'https://www.openstreetmap.org/copyright', name: 'OpenStreetMap' };
    if (settings.map === 'custom' && settings.tiles) return { tiles: settings.tiles, credit: settings.tilesCredit, link: settings.tilesCreditLink, name: settings.tilesCredit };
    if (settings.map === 'sample') return { picture: 'images/sample-map.svg', credit: '', link: '', name: '' };
    return null;
  }

  // words: { label, zoomIn, zoomOut }
  function makeMap(holder, settings, words) {
    const source = mapSource(settings);
    const box = h('div', { class: 'map', role: 'application', 'aria-label': words.label });
    App.replace(holder, box, source.credit && h('p', { class: 'map-credit' }, source.link ? App.outsideLink({ href: source.link }, source.credit) : source.credit));
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map = L.map(box, { attributionControl: false, zoomControl: false, zoomAnimation: !calm, fadeAnimation: !calm, markerZoomAnimation: !calm, minZoom: source.picture ? 13 : 2, maxZoom: source.picture ? 16 : 19 });
    L.control.zoom({ zoomInTitle: words.zoomIn, zoomOutTitle: words.zoomOut }).addTo(map);
    map.setView(settings.centre || [0, 0], settings.zoom);
    if (source.picture) {
      L.imageOverlay(source.picture, TOWN).addTo(map);
      map.setMaxBounds(TOWN);
    } else {
      L.tileLayer(source.tiles, { maxZoom: 19 }).addTo(map);
    }
    const pins = L.layerGroup().addTo(map);
    const byId = new Map();

    // items: [{ id, position, number, name, body }], where body builds what the pin opens.
    function show(items) {
      pins.clearLayers();
      byId.clear();
      for (const item of items) {
        const icon = L.divIcon({ html: h('span', {}, item.number), className: 'pin', iconSize: [34, 34], iconAnchor: [17, 40], popupAnchor: [0, -38] });
        const marker = L.marker(item.position, { icon, alt: item.name, title: item.name, keyboard: true }).addTo(pins);
        marker.getElement().setAttribute('aria-label', (item.number ? item.number + ', ' : '') + item.name);
        if (item.body) marker.bindPopup(item.body, { closeButton: false, minWidth: 180, maxWidth: 260 });
        byId.set(item.id, marker);
      }
      fit(items);
    }

    function fit(items) {
      map.invalidateSize({ animate: false });
      if (items.length) map.fitBounds(items.map((item) => item.position), { padding: [45, 45], maxZoom: 15, animate: false });
      else map.setView(settings.centre || [0, 0], settings.zoom, { animate: false });
    }

    function focus(id) {
      const marker = byId.get(id);
      if (!marker) return;
      map.invalidateSize({ animate: false });
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 15), { animate: false });
      marker.openPopup();
    }

    return { show, fit, focus, map };
  }

  // For staff: press the map to choose a spot. onpick gets [latitude, longitude].
  function pickOnMap(holder, settings, position, onpick) {
    const words = { label: 'Map. Press a spot to choose it, or type the position in the box.', zoomIn: 'Zoom in', zoomOut: 'Zoom out' };
    const map = makeMap(holder, position ? { ...settings, centre: position } : settings, words);
    const mark = (spot) => map.show(spot ? [{ id: 'spot', position: spot, number: '', name: 'Chosen spot' }] : []);
    if (position) mark(position);
    map.map.on('click', (event) => {
      const spot = [event.latlng.lat, event.latlng.lng].map((n) => Math.round(n * 1e5) / 1e5);
      const [view, zoom] = [map.map.getCenter(), map.map.getZoom()];
      mark(spot);
      map.map.setView(view, zoom, { animate: false });
      onpick(spot);
    });
    return map;
  }

  Object.assign(App, { mapSource, makeMap, pickOnMap });
})(globalThis);
