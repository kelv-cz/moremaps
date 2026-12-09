/* Laniakea 2D: a fixed perspective projection of the measured galaxy catalog.
   This view is intentionally independent of the interactive 3D camera. */
(function () {
  'use strict';

  var D2R = Math.PI / 180;
  var CAMERA = {
    latitude: -68.64034,
    longitude: -82.66728,
    zoom: 4.2,
    fov: 45,
    distance: 600 / Math.pow(2, 4.2),
    sceneUnitsPerMly: 0.16,
    planeUnitsPerNdc: 47.46,
    near: 0.5
  };
  var homeView = { center: [0, 0], zoom: 3 };
  var rx = CAMERA.latitude * D2R;
  var ry = -CAMERA.longitude * D2R;
  var cosX = Math.cos(rx), sinX = Math.sin(rx);
  var cosY = Math.cos(ry), sinY = Math.sin(ry);
  var tangent = Math.tan(CAMERA.fov * D2R / 2);

  function projectSpherical(raDegrees, decDegrees, distanceMly) {
    var ra = Number(raDegrees) * D2R;
    var dec = Number(decDegrees) * D2R;
    var radius = Number(distanceMly) * CAMERA.sceneUnitsPerMly;
    if (![ra, dec, radius].every(Number.isFinite)) return [0, 0, 0];
    if (radius === 0) return [0, 0, 0];

    // Match laniakea3d.js: the group receives [x, depth, -north], then rotates
    // around X and Y. Perspective is baked into this separate 2D plane.
    var x = radius * Math.cos(dec) * Math.cos(ra);
    var depth = radius * Math.cos(dec) * Math.sin(ra);
    var minusNorth = -radius * Math.sin(dec);
    // Three.js Euler XYZ composes Y before X for vectors: R_x * R_y * R_z.
    var rotatedX = cosY * x + sinY * minusNorth;
    var yAfterY = depth;
    var zAfterY = -sinY * x + cosY * minusNorth;
    var rotatedY = cosX * yAfterY - sinX * zAfterY;
    var cameraZ = sinX * yAfterY + cosX * zAfterY;
    var cameraDepth = CAMERA.distance - cameraZ;
    if (cameraDepth <= CAMERA.near) return [100000, 100000, 0];

    return [
      (rotatedX / cameraDepth / tangent) * CAMERA.planeUnitsPerNdc,
      (rotatedY / cameraDepth / tangent) * CAMERA.planeUnitsPerNdc,
      0
    ];
  }

  function featurePosition(feature) {
    var p = feature.properties || {};
    return projectSpherical(p.ra_deg, p.dec_deg, p.distance_mly);
  }

  function resetHome() {
    this._closePopupToBase();
    this._flatCenter.set(homeView.center[0], 0, homeView.center[1]);
    this._flatZoom = homeView.zoom;
    this._syncUrl();
    this._dirty = true;
  }

  function makeGlowTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    var ctx = canvas.getContext('2d');
    var gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(.22, 'rgba(255,255,255,.9)');
    gradient.addColorStop(.55, 'rgba(255,255,255,.32)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    var texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  var packedCatalog=new WeakMap();
  function addCatalogPoints(scene) {
    if (!scene || !scene._group || !scene._container || !scene._container.isConnected || scene._snapshotPoints || !window.rmLaniakea2DSnapshot) return;
    var buckets = window.rmLaniakea2DSnapshot.points || {};
    var definitions = [
      ['cf4', 0xffd477, 3.2, .92],
      ['twomrs', 0xe4bd7a, 2.7, .64],
      ['contextCf4', 0x809bd0, 2.8, .55],
      ['context2mrs', 0x7089bd, 2.4, .38]
    ];
    var texture = makeGlowTexture();
    scene._snapshotPoints = [];
    definitions.forEach(function (definition, index) {
      var rows = buckets[definition[0]] || [];
      var positions=packedCatalog.get(rows);
      if(!positions){var values=[];rows.forEach(function(row){if(!row||!Number.isFinite(Number(row[0]))||!Number.isFinite(Number(row[1])))return;values.push(Number(row[0]),0,-Number(row[1]));});positions=new Float32Array(values);packedCatalog.set(rows,positions);}
      if (!positions.length) return;
      var geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      var material = new THREE.PointsMaterial({
        map: texture,
        color: definition[1],
        size: definition[2],
        sizeAttenuation: false,
        transparent: true,
        opacity: definition[3],
        alphaTest: .018,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      });
      var cloud = new THREE.Points(geometry, material);
      cloud.renderOrder = index;
      scene._group.add(cloud);
      scene._snapshotPoints.push(cloud);
    });
    scene._snapshotTexture = texture;
    scene._dirty = true;
  }

  function layoutVisibleLabels(scene) {
    if (!scene || !scene._container) return;
    var container = scene._container.getBoundingClientRect();
    var width = scene._container.clientWidth || 1;
    var height = scene._container.clientHeight || 1;
    var records = [];
    var signature = width + 'x' + height;
    var markers = scene._markers || [];
    markers.forEach(function (button) {
      var tip = button.querySelector('.rm-stars3d-tip');
      if (!tip) return;
      if (getComputedStyle(button).display === 'none') {
        tip.style.setProperty('display', 'none', 'important');
        signature += '|hidden';
        return;
      }
      tip.style.setProperty('display', 'block', 'important');
      var marker = button.getBoundingClientRect();
      var label = tip.getBoundingClientRect();
      var name = button.__rmFeature && button.__rmFeature.properties && button.__rmFeature.properties.name || '';
      var record = {
        button: button,
        tip: tip,
        name: name,
        x: marker.left - container.left,
        y: marker.top - container.top,
        markerWidth: marker.width,
        markerHeight: marker.height,
        labelWidth: label.width,
        labelHeight: label.height
      };
      records.push(record);
      signature += '|' + name + ':' + Math.round(record.x) + ',' + Math.round(record.y) + ',' + Math.round(label.width) + ',' + Math.round(label.height);
    });
    if (signature === scene._laniakeaLabelLayoutSignature) return;

    var priority = {
      'Local Galaxies': 100,
      'Great Attractor': 95,
      'Virgo Cluster': 90,
      'Norma Cluster': 85,
      'Hydra Cluster': 85,
      'Dorado Group': 80,
      'Pavo-Indus': 80,
      'Pavo Cluster': 80,
      'Cancer Cluster': 80
    };
    records.sort(function (a, b) { return (priority[b.name] || 0) - (priority[a.name] || 0); });

    var occupied = [];
    records.forEach(function (record) {
      occupied.push({
        x: record.x,
        y: record.y,
        width: record.markerWidth,
        height: record.markerHeight
      });
    });
    var directions = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
    records.forEach(function (record) {
      var centerX = record.x + record.markerWidth / 2;
      var centerY = record.y + record.markerHeight / 2;
      var best = null;
      for (var ring = 0; ring <= 18 && !best; ring++) {
        var ringBest = null;
        directions.forEach(function (direction) {
          var dx = direction[0], dy = direction[1];
          var spread = ring * 12;
          var distanceX = record.markerWidth / 2 + record.labelWidth / 2 + 5 + spread;
          var distanceY = record.markerHeight / 2 + record.labelHeight / 2 + 5 + spread;
          var x = centerX + dx * distanceX - record.labelWidth / 2;
          var y = centerY + dy * distanceY - record.labelHeight / 2;
          x = Math.max(3, Math.min(width - record.labelWidth - 3, x));
          y = Math.max(3, Math.min(height - record.labelHeight - 3, y));
          var overlap = 0;
          occupied.forEach(function (other) {
            overlap += Math.max(0, Math.min(x + record.labelWidth, other.x + other.width) - Math.max(x, other.x)) *
              Math.max(0, Math.min(y + record.labelHeight, other.y + other.height) - Math.max(y, other.y));
          });
          var score = overlap * 10000 + Math.hypot(x + record.labelWidth / 2 - centerX, y + record.labelHeight / 2 - centerY);
          if (!ringBest || score < ringBest.score) ringBest = { x: x, y: y, score: score, overlap: overlap };
        });
        if (ringBest && ringBest.overlap === 0) best = ringBest;
      }
      if (!best) best = ringBest;
      if (!best) return;
      record.tip.style.setProperty('left', (best.x - record.x) + 'px', 'important');
      record.tip.style.setProperty('top', (best.y - record.y) + 'px', 'important');
      record.tip.style.setProperty('right', 'auto', 'important');
      record.tip.style.setProperty('bottom', 'auto', 'important');
      record.tip.style.setProperty('transform', 'none', 'important');
      record.tip.style.setProperty('z-index', '20', 'important');
      record.tip.__rmLaniakeaLabelVisible = true;
      occupied.push({ x: best.x, y: best.y, width: record.labelWidth, height: record.labelHeight });
    });
    scene._laniakeaLabelLayoutSignature = signature;
  }

  rmRegisterSpaceFlat({
    key: 'laniakea',
    title: 'Laniakea Supercluster',
    api: 'rmLaniakeaFlat',
    cx: 0,
    cy: 0,
    k: 1,
    minZoom: -3,
    maxZoom: 12,
    units: 2.4,
    resumeFromSphere: false,
    position: featurePosition,
    locatePosition: function () { return [0, 0, 0]; },
    attribution: '<a href="https://doi.org/10.1038/nature13674" target="_blank" rel="noopener" title="The Laniakea supercluster · Tully et al. 2014">Laniakea · Tully 2014</a> · <a href="https://vizier.cfa.harvard.edu/viz-bin/VizieR-3?-source=J/ApJ/944/94/table2" target="_blank" rel="noopener" title="Cosmicflows-4 · Tully et al. 2023 · CDS/VizieR DOI: 10.26093/cds/vizier.19440094">CF4 · CDS/VizieR</a>',
    methods: {
      _responsiveHomeView: function () { return { center: homeView.center.slice(), zoom: homeView.zoom }; },
      resetHome: resetHome
    },
    popupBuilder: window.rmBuildLaniakeaPopupData,
    onAdd: function () {
      this._renderer.domElement.style.transform = 'translateZ(0)';
      this._renderer.domElement.style.willChange = 'transform';
      var oldLegend = this._container.querySelector('.rm-laniakea-snapshot-key');
      if (oldLegend) oldLegend.remove();
      if (typeof window.rmLoadScriptOnce === 'function') {
        var scene = this;
        window.rmLoadScriptOnce('data/laniakea2d-snapshot.js?v=20261116-clean-catalog-restore-1', function (ok) {
          if (ok) addCatalogPoints(scene);
        });
      }
    },
    onRemove: function () {
      this._snapshotPoints = null;
      this._snapshotTexture = null;
      this._laniakeaLabelLayoutSignature = null;
      var scale = window.__rmScaleControl;
      if (scale && scale._mLine) {
        scale._mLine.style.display = '';
        if (scale._mLine.parentElement) scale._mLine.parentElement.style.display = '';
      }
    },
    buildScene: function () {
      var self = this;
      this._flatSprites = [];
      this._features().forEach(function (feature) {
        var icon = rmLaniakeaIcon(feature);
        var size = icon.options.iconSize[0];
        var pad=32;
        var canvas=rmFlatRaster('laniakea|'+size+'|'+icon.options.html,function(){
        var box = document.createElement('div');
        box.innerHTML = icon.options.html;
        var canvas = document.createElement('canvas');
        canvas.width = canvas.height = (size + pad * 2) * 2;
        var context = canvas.getContext('2d');
        context.scale(2, 2);
        Array.from(box.querySelectorAll('span')).forEach(function (particle) {
          var style = particle.style;
          var x = parseFloat(style.left), y = parseFloat(style.top);
          if (style.left === '50%') x = size / 2;
          if (style.top === '50%') y = size / 2;
          var radius = parseFloat(style.width) / 2;
          var blur = /0px 0px ([\d.]+)px/.exec(style.boxShadow);
          context.fillStyle = style.backgroundColor;
          context.shadowColor = style.backgroundColor;
          context.shadowBlur = blur ? Number(blur[1]) * 2 : 0;
          context.beginPath();
          context.arc(pad + x, pad + y, radius, 0, Math.PI * 2);
          context.fill();
        });
        return canvas;});
        var texture = new THREE.CanvasTexture(canvas);
        var sprite = new THREE.Sprite(new THREE.SpriteMaterial({
          map: texture, transparent: true, depthTest: false, depthWrite: false
        }));
        var position = self._flatP3(feature);
        sprite.position.set(position[0], 0, -position[1]);
        sprite.renderOrder = 10;
        sprite.userData.pixelSize = size + pad * 2;
        self._group.add(sprite);
        self._flatSprites.push(sprite);
      });
    },
    updateSprites: function () {
      var pixelsPerUnit = this._ppu();
      (this._flatSprites || []).forEach(function (sprite) {
        var zoomFactor = sprite.userData.zoomInvariant ? 1 : Math.min(1, Math.max(.22, Math.pow(1.65, this._flatZoom - 5)));
        var size = sprite.userData.pixelSize / pixelsPerUnit * zoomFactor;
        var aspect = Number(sprite.userData.aspectRatio) || 1;
        sprite.scale.set(size, size / aspect, 1);
      }, this);
    },
    styleMarker: function (button) {
      var name = button.__rmFeature.properties.name;
      var tip = button.querySelector('.rm-stars3d-tip');
      if (name === 'Local Galaxies') {
        button.classList.add('rm-laniakea-flat-home');
        tip.classList.add('rm-stars3d-tip-sun');
      } else if (name === 'Great Attractor') {
        button.classList.add('rm-laniakea-flat-attractor');
      }
    },
    project: function () { layoutVisibleLabels(this); },
    updateScale: function () {
      var scale = window.__rmScaleControl;
      if (!scale || !scale._mLine) return;
      scale._mLine.style.display = 'none';
      scale._mLine.title = 'Perspective projection: apparent scale varies with depth';
      if (scale._mLine.parentElement) scale._mLine.parentElement.style.display = 'none';
    }
  });

  var style = document.createElement('style');
  style.textContent = '.rm-laniakea2d-scene .rm-stars3d-marker{background:transparent!important;border:0!important;box-shadow:none!important;}.rm-laniakea2d-scene .rm-stars3d-marker .rm-stars3d-tip{left:calc(50% + 10px)!important;top:50%!important;bottom:auto!important;transform:translateY(-50%)!important;}.rm-laniakea2d-scene .rm-stars3d-marker.rm-laniakea-flat-home .rm-stars3d-tip{left:auto!important;right:calc(50% + 10px)!important;}.rm-laniakea2d-scene .rm-stars3d-marker.rm-laniakea-flat-attractor .rm-stars3d-tip{left:50%!important;top:auto!important;bottom:calc(50% + 10px)!important;transform:translateX(-50%)!important;}.rm-laniakea2d-scene .rm-stars3d-marker.rm-space3d-selected::after{display:block!important;width:22px!important;height:22px!important;border:3px solid #ffff00!important;}.rm-laniakea2d-scene .rm-laniakea-flat-home{z-index:4000!important;}.rm-laniakea2d-scene .rm-laniakea-flat-home::before{content:"";position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);border:2px solid #a8efb0;border-radius:50%;box-shadow:0 0 5px #a8efb0;pointer-events:none;}.rm-laniakea2d-scene .rm-universe2d-hit{width:12px;height:12px;left:3px;top:3px;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key{position:absolute;left:12px;top:58px;z-index:40;max-width:min(270px,calc(100% - 24px));box-sizing:border-box;padding:6px 9px;border:1px solid rgba(219,184,111,.42);border-radius:7px;background:rgba(4,9,16,.88);color:#e7e8ed;font:11px/1.45 Arial,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.28);pointer-events:auto;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key summary{display:flex;align-items:center;gap:7px;cursor:pointer;list-style:none;white-space:nowrap;color:#f0d9a4;letter-spacing:.02em;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key summary::-webkit-details-marker{display:none;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key summary::after{content:"⌄";margin-left:4px;color:#c9b47e;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key[open] summary::after{content:"⌃";}.rm-laniakea2d-scene .rm-laniakea-key-gold,.rm-laniakea2d-scene .rm-laniakea-key-blue{display:inline-block;width:8px;height:8px;border-radius:50%;vertical-align:middle;margin-right:5px;background:#ffd477;box-shadow:0 0 6px currentColor;}.rm-laniakea2d-scene .rm-laniakea-key-blue{background:#809bd0;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key div{margin-top:7px;max-width:250px;color:#c5ccd6;}.rm-laniakea2d-scene .rm-laniakea-snapshot-key a{display:inline-block;margin-top:5px;color:#f1d58f;text-decoration:underline;text-underline-offset:2px;}@media(max-width:700px){.rm-laniakea2d-scene .rm-laniakea-snapshot-key{top:54px;left:9px;max-width:220px;font-size:10px;}}';
  document.head.appendChild(style);
})();
