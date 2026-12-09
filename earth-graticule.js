(function () {
  'use strict';

  const id = '53';
  const radians = Math.PI / 180;
  const mercator = lat => Math.asinh(Math.tan(lat * radians)) / radians;
  const latitude = y => Math.atan(Math.sinh(y * radians)) / radians;
  const steps = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 20, 30, 45, 90, 180];
  const czech = document.documentElement.lang === 'cs';
  const parallels = [
    [66.562, czech ? 'Severní polární kruh' : 'Arctic Circle'],
    [23.438, czech ? 'Obratník Raka' : 'Tropic of Cancer'],
    [0, czech ? 'Rovník' : 'Equator'],
    [-23.438, czech ? 'Obratník Kozoroha' : 'Tropic of Capricorn'],
    [-66.562, czech ? 'Jižní polární kruh' : 'Antarctic Circle']
  ];
  const meridian = czech ? 'Nultý poledník' : 'Prime Meridian';
  let lastSearch;
  let enabled = false;

  function active() {
    if (location.search !== lastSearch) {
      lastSearch = location.search;
      enabled = (new URLSearchParams(lastSearch).get('v') || '').split('-').includes(id);
    }
    return enabled;
  }

  function available() {
    const map = window.map;
    return !!(map && window.layer_earth_2d && map.hasLayer(window.layer_earth_2d) &&
      !window.rmEarthGlobeOptions?.isGlobe());
  }

  function toggle() {
    const on = !active();
    const url = new URL(location.href);
    const ids = (url.searchParams.get('v') || '').split('-').filter(value => value && value !== id);
    if (on) ids.push(id);
    if (ids.length) url.searchParams.set('v', ids.join('-'));
    else url.searchParams.delete('v');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  function degrees(value, positive, negative, precision = 4) {
    const rounded = Number(Math.abs(value).toFixed(precision));
    return rounded + '°' + (rounded ? ' ' + (value > 0 ? positive : negative) : '');
  }

  function draw(scene) {
    let canvas = scene._graticuleCanvas;
    if (!active() || window.rmEarthGlobeOptions?.isGlobe()) {
      if (canvas) canvas.style.display = "none";
      return;
    }
    if (!canvas || canvas.parentNode !== scene._container) {
      canvas = scene._graticuleCanvas = document.createElement('canvas');
      canvas.className = 'rm-earth-graticule';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
      scene._container.appendChild(canvas);
    }
    canvas.style.display = "";
    const w = canvas.clientWidth, h = canvas.clientHeight, p = scene._ppu();
    if (!w || !h || !p) return;
    const {x: lng, z: centerY} = scene._flatCenter;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const key = [w, h, p, lng, centerY, ratio, scene._earthBase].join('|');
    if (canvas._drawKey === key) return;
    canvas._drawKey = key;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const x = lon => w / 2 + (lon - lng) * p;
    const y = lat => h / 2 + (-mercator(lat) - centerY) * p;
    const blank = scene._earthBase === 'blank';
    const west = lng - w / (2 * p), east = lng + w / (2 * p);
    const left = blank ? Math.max(-180, west) : west;
    const right = blank ? Math.min(180, east) : east;
    if (left >= right) return;
    const xMin = Math.max(0, x(left)), xMax = Math.min(w, x(right));
    const top = Math.max(0, y(85.05112878)), bottom = Math.min(h, y(-85.05112878));
    if (top >= bottom) return;
    const step = steps.find(value => value * p >= (w < 600 ? 62 : 70)) || 180;
    const labelY = Math.max(w < 600 ? 120 : 68, top + 13);
    const labelX = Math.min(w - 26, xMax - 30);
    const dark = ['blank', 'photo', 'dark', 'night', 'rail'].includes(scene._earthBase);
    const ink = dark ? '#e5f5ff' : '#173951';
    const halo = dark ? '#071a2b' : '#fff';
    const major = dark ? '#bceaff' : '#11577a';

    function line(x1, y1, x2, y2, special = false, dashed = false) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = special ? major : ink;
      ctx.globalAlpha = special ? 0.85 : 0.29;
      ctx.lineWidth = special ? 1.4 : 1;
      ctx.setLineDash(dashed ? [7, 5] : []);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function label(value, px, py, special = false) {
      ctx.font = (special ? '600 12px' : '11px') + ' system-ui, sans-serif';
      const width = ctx.measureText(value).width;
      if (py < 12 || py > h - 12 || px < width / 2 + 8 || px > w - width / 2 - 8) return;
      if (special) {
        ctx.beginPath();
        ctx.roundRect(px - width / 2 - 7, py - 10, width + 14, 20, 10);
        ctx.fillStyle = halo;
        ctx.fill();
      }
      ctx.fillStyle = special ? major : ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = halo;
      ctx.lineWidth = 3;
      ctx.strokeText(value, px, py);
      ctx.fillText(value, px, py);
    }

    for (let index = Math.ceil(left / step); index <= Math.floor(right / step); index++) {
      const lon = index * step;
      const wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(wrapped) < 1e-8) continue;
      line(x(lon), top, x(lon), bottom);
      if (labelY < bottom) label(Math.abs(wrapped) === 180 ? '180°' : degrees(wrapped, 'E', 'W'), x(lon), labelY);
    }
    const north = latitude(-centerY + h / (2 * p));
    const south = latitude(-centerY - h / (2 * p));
    for (let index = Math.ceil(south / step); index <= Math.floor(north / step); index++) {
      const lat = index * step;
      if (Math.abs(lat) > 85.051129 || parallels.some(([special]) => Math.abs(y(lat) - y(special)) < 14)) continue;
      line(xMin, y(lat), xMax, y(lat));
      if (Math.abs(y(lat) - labelY) > 16) label(degrees(lat, 'N', 'S'), labelX, y(lat));
    }

    for (let lon = Math.ceil(left / 360) * 360; lon <= right; lon += 360) {
      line(x(lon), top, x(lon), bottom, true);
      label(meridian + ' · 0°', Math.max(67, Math.min(w - 67, x(lon))), Math.min(bottom - 12, labelY + 23), true);
    }
    parallels.forEach(([lat, name]) => {
      const py = y(lat);
      if (py < top || py > bottom) return;
      line(xMin, py, xMax, py, true, lat !== 0);
      label(name + ' · ' + degrees(lat, 'N', 'S', 2), xMin + (xMax - xMin) * (w < 600 ? 0.38 : 0.23), py, true);
    });
  }

  window.rmEarthGraticule = {active, available, toggle, draw};
})();

