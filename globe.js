/* Rawmaps globe bundle: Earth, Moon and Mars helpers */

/* ===== earth.globe.fast.js ===== */
(function () {
  "use strict";

  if (window.__rmEarthGlobeFastPatched) return;
  window.__rmEarthGlobeFastPatched = true;

  var originalMakeTexture = window.rmEarthGlobeMakeTexture;
  var cache = Object.create(null);
  var physicalStrips = {
    generation: 0,
    images: [],
    textures: [],
    callbacks: [],
    loaded: 0,
    loading: false,
    ready: false,
    failed: false,
    users: 0,
  };
  var detailedTiles = { generation: 0, tiles: new Map(), layer: null, stamp: "", timer: 0, pending: null, lastCheck: 0 };

  function disposeDetailedTiles(layer) {
    if (detailedTiles.timer) clearTimeout(detailedTiles.timer);
    detailedTiles.timer = 0;
    detailedTiles.pending = null;
    if (detailedTiles.layer === layer) {
      detailedTiles.generation++;
      detailedTiles.tiles.forEach(function (tile) {
        if (tile.mesh && layer && layer._group) {
          try { layer._group.remove(tile.mesh); } catch (_eRemoveTile) {}
          try { tile.mesh.geometry.dispose(); } catch (_eDisposeGeometry) {}
          try { tile.mesh.material.map.dispose(); } catch (_eDisposeMap) {}
          try { tile.mesh.material.dispose(); } catch (_eDisposeMaterial) {}
        }
        if (tile.image && !tile.mesh) {
          try { tile.image.onload = tile.image.onerror = null; tile.image.src = ""; } catch (_eCancelTile) {}
        }
      });
      if (layer) layer.__rmTerrainTileMeshes = null;
      detailedTiles.tiles.clear();
      detailedTiles.layer = null;
      detailedTiles.stamp = "";
    }
  }

  function terrainGeometry(x, y, z, segments, longitudeOffset) {
    var n = Math.pow(2, z), size = 360 / n, lon0 = -180 + x * size + longitudeOffset, merc0 = -180 + y * size;
    var positions = [], uvs = [], indices = [];
    for (var row = 0; row <= segments; row++) {
      var mercY = merc0 + size * row / segments;
      var lat = Math.atan(Math.sinh(-mercY * Math.PI / 180));
      var theta = Math.PI / 2 - lat;
      for (var col = 0; col <= segments; col++) {
        var lon = (lon0 + size * col / segments + 180) * Math.PI / 180;
        var sinTheta = Math.sin(theta);
        positions.push(-Math.cos(lon) * sinTheta * 1.0015, Math.cos(theta) * 1.0015, Math.sin(lon) * sinTheta * 1.0015);
        uvs.push(col / segments, 1 - row / segments);
      }
    }
    for (var r = 0; r < segments; r++) for (var c = 0; c < segments; c++) {
      var a = r * (segments + 1) + c, b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function visibleTerrainTiles(layer, zoom) {
    var camera = layer._camera, d = Number(layer._zoom) || 3.1;
    if (!camera || !layer._group || !isFinite(d)) return { tiles: [], center: { x: 0, y: 0 } };
    var aspect = Math.max(.5, Number(camera.aspect) || 1), tanV = Math.tan((Number(camera.fov) || 38) * Math.PI / 360), samples = [];
    var n = Math.pow(2, zoom), q = layer._group.quaternion && layer._group.quaternion.clone().conjugate(), centerTile = null;
    function addRay(nx, ny) {
      var dx = nx * aspect * tanV, dy = ny * tanV, dz = -1, inv = 1 / Math.hypot(dx, dy, dz);
      dx *= inv; dy *= inv; dz *= inv;
      var b = d * dz, disc = b * b - (d * d - 1);
      if (disc < 0) return;
      var t = -b - Math.sqrt(disc);
      if (t <= 0) return;
      var p = new THREE.Vector3(dx * t, dy * t, d + dz * t);
      if (q) p.applyQuaternion(q);
      var lat = Math.asin(Math.max(-.999999, Math.min(.999999, p.y))) * 180 / Math.PI;
      var lon = Math.atan2(p.z, -p.x) * 180 / Math.PI;
      // GlobeLayer and EarthGlobeLayer have different built-in 3D orientation offsets.
      var longitudeOffset = layer._baseGlobeMaterial ? -180 : 90;
      var sourceLon = lon - longitudeOffset;
      var fx = ((sourceLon + 180) / 360 * n + n) % n;
      var fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
      samples.push([fx, fy]);
      if (nx === 0 && ny === 0) centerTile = { x: Math.max(0, Math.min(n - 1, Math.floor(fx))), y: Math.max(0, Math.min(n - 1, Math.floor(fy))) };
    }
    for (var i = 0; i <= 12; i++) {
      var u = -1 + i / 6;
      addRay(u, -1); addRay(u, 1); addRay(-1, u); addRay(1, u);
    }
    addRay(0, 0);
    if (!samples.length) return { tiles: [], center: { x: 0, y: 0 } };
    var xs = samples.map(function (p) { return p[0]; }), ys = samples.map(function (p) { return p[1]; });
    var x0 = Math.max(0, Math.floor(Math.min.apply(null, xs)) - 1), x1 = Math.min(n - 1, Math.floor(Math.max.apply(null, xs)) + 1);
    var y0 = Math.max(0, Math.floor(Math.min.apply(null, ys)) - 1), y1 = Math.min(n - 1, Math.floor(Math.max.apply(null, ys)) + 1);
    var out = [];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) out.push({ z: zoom, x: x, y: y });
    return { tiles: out, center: centerTile || { x: Math.floor((x0 + x1) / 2), y: Math.floor((y0 + y1) / 2) } };
  }

  function installDetailedTerrain(layer, tiles, tileZoom, centerX, centerY, stamp) {
    disposeDetailedTiles(detailedTiles.layer);
    detailedTiles.layer = layer;
    detailedTiles.stamp = stamp;
    var generation = ++detailedTiles.generation, tileMap = new Map();
    // The old GlobeLayer's XYZ source is 180° away from its sphere coordinates,
    // but terrainGeometry already accounts for that in its lon+180 conversion.
    // Keep source selection and mesh placement offsets separate: applying -180
    // to the geometry a second time moves the selected tile to the far side.
    var geometryLongitudeOffset = layer._baseGlobeMaterial ? 0 : 90;
    layer.__rmTerrainTileMeshes = [];
    tiles.sort(function (a, b) {
      return Math.abs(a.x - centerX) + Math.abs(a.y - centerY) - Math.abs(b.x - centerX) - Math.abs(b.y - centerY);
    });
    tiles.forEach(function (tile) {
      var key = tile.z + "/" + tile.x + "/" + tile.y, image = new Image();
      var entry = { image: image, mesh: null };
      tileMap.set(key, entry);
      image.crossOrigin = "anonymous";
      image.decoding = "async";
      image.onload = function () {
        if (generation !== detailedTiles.generation || detailedTiles.layer !== layer || layer._baseKey !== "physical") return;
        var texture = new THREE.Texture(image);
        texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
        texture.anisotropy = 8;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        // GlobeLayer also draws translucent sphere overlays. Three.js renders opaque
        // and transparent meshes in separate passes, so these tile meshes must join
        // the transparent pass to actually sit above the low-resolution base texture.
        var material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide, transparent: true, opacity: 1, depthTest: false, depthWrite: false });
        var mesh = new THREE.Mesh(terrainGeometry(tile.x, tile.y, tile.z, 12, geometryLongitudeOffset), material);
        mesh.renderOrder = 2.1;
        mesh.raycast = function () {};
        layer._group.add(mesh);
        entry.mesh = mesh;
        layer.__rmTerrainTileMeshes.push(entry);
        try { layer._render(); } catch (_eRenderTile) {}
      };
      image.onerror = function () { entry.failed = true; };
      image.src = "/tiles/earth/" + tile.z + "/" + tile.x + "/" + tile.y + ".png";
    });
    detailedTiles.tiles = tileMap;
  }

  function updateDetailedTerrain() {
    // Terrain now uses the shared external topographic texture; discard legacy local tile overlays.
    if (detailedTiles.layer) disposeDetailedTiles(detailedTiles.layer);
  }

  function releasePhysicalStripsIfUnused() {
    if (physicalStrips.users || physicalStrips.loading) return;
    physicalStrips.generation++;
    physicalStrips.textures.forEach(function (texture) { try { texture.dispose(); } catch (_eDispose) {} });
    physicalStrips.images.forEach(function (image) {
      try { image.onload = image.onerror = null; image.src = ""; } catch (_eImage) {}
    });
    physicalStrips.images = [];
    physicalStrips.textures = [];
    physicalStrips.callbacks = [];
    physicalStrips.loaded = 0;
    physicalStrips.ready = false;
    physicalStrips.failed = false;
  }

  function loadPhysicalStrips(callback) {
    if (physicalStrips.ready) return setTimeout(function () { callback(true); }, 0);
    if (physicalStrips.failed) return setTimeout(function () { callback(false); }, 0);
    physicalStrips.callbacks.push(callback);
    if (physicalStrips.loading) return;

    physicalStrips.loading = true;
    var generation = ++physicalStrips.generation;
    function finish(ok) {
      if (generation !== physicalStrips.generation) return;
      physicalStrips.loading = false;
      physicalStrips.ready = ok;
      physicalStrips.failed = !ok;
      var callbacks = physicalStrips.callbacks.splice(0);
      callbacks.forEach(function (fn) { try { fn(ok); } catch (_eCallback) {} });
    }

    for (var index = 0; index < 4; index++) {
      (function (stripIndex) {
        var image = new Image();
        physicalStrips.images[stripIndex] = image;
        image.decoding = "async";
        image.onload = function () {
          if (generation !== physicalStrips.generation) return;
          var texture = new THREE.Texture(image);
          texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
          texture.wrapS = THREE.ClampToEdgeWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.anisotropy = 16;
          texture.generateMipmaps = false;
          texture.minFilter = THREE.LinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.needsUpdate = true;
          physicalStrips.textures[stripIndex] = texture;
          physicalStrips.loaded++;
          if (physicalStrips.loaded === 4) finish(true);
        };
        image.onerror = function () { finish(false); };
        image.src = "/images/earth/basemaps/physical-strip-" + stripIndex + ".webp";
      })(index);
    }
  }

  function removePhysicalStrips(layer) {
    if (!layer || !layer.__rmPhysicalTileMeshes) return;
    layer.__rmPhysicalTileMeshes.forEach(function (mesh) {
      try { layer._group.remove(mesh); } catch (_eRemove) {}
      try { mesh.geometry.dispose(); } catch (_eGeometry) {}
      try { mesh.material.dispose(); } catch (_eMaterial) {}
    });
    layer.__rmPhysicalTileMeshes = null;
    if (layer.__rmPhysicalBaseMesh) layer.__rmPhysicalBaseMesh.visible = true;
    layer.__rmPhysicalBaseMesh = null;
    physicalStrips.users = Math.max(0, physicalStrips.users - 1);
    releasePhysicalStripsIfUnused();
    try { if (typeof layer._render === "function") layer._render(); } catch (_eRender) {}
  }

  function applyPhysicalStrips(layer) {
    if (!layer || layer._isEez || !layer._group || layer.__rmPhysicalTileMeshes) return;
    loadPhysicalStrips(function (ok) {
      if (!ok || layer._baseKey !== "physical" || sourceZoomFor(layer, "physical") < 4 || layer.__rmPhysicalTileMeshes) return;
      var baseMesh = layer._group.children.find(function (child) { return child.material === layer._baseGlobeMaterial; });
      if (!baseMesh) return;
      var meshes = [];
      for (var index = 0; index < 4; index++) {
        var geometry = new THREE.SphereGeometry(1.0005, 96, 96, index * Math.PI / 2, Math.PI / 2);
        var material = new THREE.MeshBasicMaterial({
          map: physicalStrips.textures[index],
          color: 0xffffff,
          side: THREE.FrontSide,
          depthWrite: false,
          depthTest: false,
        });
        var mesh = new THREE.Mesh(geometry, material);
        mesh.raycast = function () {};
        mesh.renderOrder = 0.5;
        layer._group.add(mesh);
        meshes.push(mesh);
      }
      layer.__rmPhysicalTileMeshes = meshes;
      layer.__rmPhysicalBaseMesh = baseMesh;
      physicalStrips.users++;
      baseMesh.visible = false;
      try { if (typeof layer._render === "function") layer._render(); } catch (_eRender) {}
    });
  }

  function keyOf(value) {
    value = String(value || "physical").toLowerCase();
    if (value === "topo") value = "physical";
    return /^(physical|photo|osm|night|dark|blank|rail|hot|weather|natgeo|openfreemap|macrostrat|openinframap|soilgrids|koppen)$/.test(value) ? value : "physical";
  }

  function staticTexture(key, sourceZoom, cb) {
    if (typeof sourceZoom === "function") {
      cb = sourceZoom;
      sourceZoom = 4;
    }
    key = keyOf(key);
    if (key === "blank") return originalMakeTexture ? originalMakeTexture.apply(this, arguments) : null;
    /* OSM uses live z0-z3 label-clean tiles and classic OSM above that; route it
       through the tile texture builder in world.js instead of static globe art. */
    if (key === "rail" || key === "osm" || key === "physical") return originalMakeTexture ? originalMakeTexture.call(this, key, sourceZoom, cb) : null;
    if (!/^(photo|osm|night|dark|rail|soilgrids)$/.test(key))
      return originalMakeTexture ? originalMakeTexture.call(this, key, sourceZoom, cb) : null;

    var zoom = Number(sourceZoom);
    if (!isFinite(zoom)) zoom = 4;
    var staticJpeg = key === "rail" || key === "soilgrids";
    var detailSize = staticJpeg ? 2048 : 4096;
    var maxTextureSize = Number(window.__rmEarthGlobeMaxTextureSize) || 8192;
    var requestedSize = detailSize;
    if (key === "physical" && zoom >= 5 && maxTextureSize >= 8192) requestedSize = 8192;

    var state = cache[key];
    if (state) {
      state.requestedSize = Math.max(state.requestedSize, requestedSize);
      if (typeof cb === "function") {
        if (state.loadedSize >= requestedSize || state.failedSizes[requestedSize])
          setTimeout(function () {
            cb(state.texture);
          }, 0);
        else state.waiters.push({ size: requestedSize, callback: cb });
      }
      ensureRequestedSize(state);
      return state.texture;
    }

    var canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    var context = canvas.getContext("2d");
    context.fillStyle = "#001428";
    context.fillRect(0, 0, canvas.width, canvas.height);

    var texture = new THREE.CanvasTexture(canvas);
    try {
      texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
    } catch (_eColor) {}
    texture.wrapS = THREE.RepeatWrapping;
    texture.offset.x = 0;
    texture.anisotropy = 16;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    state = cache[key] = {
      texture: texture,
      canvas: canvas,
      context: context,
      requestedSize: requestedSize,
      loadedSize: 0,
      waiters: typeof cb === "function" ? [{ size: requestedSize, callback: cb }] : [],
      loadingSizes: Object.create(null),
      failedSizes: Object.create(null),
      previewStarted: false,
    };

    function notifyReady() {
      var remaining = [];
      state.waiters.forEach(function (waiter) {
        if (state.loadedSize >= waiter.size || state.failedSizes[waiter.size] || state.failedSizes[4096]) {
          try {
            waiter.callback(state.texture);
          } catch (_eCallback) {}
        } else remaining.push(waiter);
      });
      state.waiters = remaining;
    }

    function draw(image) {
      var width = image.naturalWidth || image.width;
      var height = image.naturalHeight || image.height;
      if (width < state.loadedSize) return;
      state.canvas.width = width;
      state.canvas.height = height;
      state.context = state.canvas.getContext("2d");
      state.context.drawImage(image, 0, 0, width, height);
      state.loadedSize = width;
      state.texture.needsUpdate = true;
      notifyReady();
    }

    function loadSize(size) {
      if (state.loadingSizes[size] || state.failedSizes[size] || state.loadedSize >= size) return;
      state.loadingSizes[size] = true;
      var detail = new Image();
      detail.decoding = "async";
      detail.onload = function () {
        try {
          draw(detail);
        } catch (_eDetail) {
          state.failedSizes[size] = true;
          notifyReady();
        }
        ensureRequestedSize(state);
      };
      detail.onerror = function () {
        state.failedSizes[size] = true;
        notifyReady();
        ensureRequestedSize(state);
      };
      detail.src = "/images/earth/basemaps/" + key + "-" + size + (staticJpeg ? ".jpg" : ".webp");
    }

    function ensureRequestedSize(current) {
      if (current.loadedSize < detailSize) {
        if (current.previewReady) loadSize(detailSize);
        return;
      }
      if (current.requestedSize >= 8192 && current.loadedSize < 8192 && !current.failedSizes[8192]) {
        loadSize(8192);
      }
    }

    var preview = new Image();
    state.previewStarted = true;
    preview.decoding = "async";
    preview.onload = function () {
      try {
        draw(preview);
      } catch (_ePreview) {}
      state.previewReady = true;
      setTimeout(function () { ensureRequestedSize(state); }, 800);
    };
    preview.onerror = function () {
      state.previewReady = true;
      ensureRequestedSize(state);
    };
    preview.src = "/images/earth/basemaps/" + key + "-2048" + (staticJpeg ? ".jpg" : ".webp");

    return state.texture;
  }

  window.rmEarthGlobeMakeTexture = function (key, sourceZoom, cb) {
    if (typeof sourceZoom === "function") cb = sourceZoom;
    key = keyOf(key);
    if (key === "blank") return originalMakeTexture ? originalMakeTexture.apply(this, arguments) : null;
    return staticTexture(key, sourceZoom, cb);
  };

  function sourceZoomFor(layer, key) {
    try {
      if (layer && layer._map && typeof layer._map.getZoom === "function") {
        var viewZoom = layer._map.getZoom();
        if (typeof window.rmEarthGlobeSourceZoomFor === "function") return window.rmEarthGlobeSourceZoomFor(key, viewZoom);
        if (key === "physical") return viewZoom >= 4 ? 4 : viewZoom >= 2 ? 1 : 0;
      }
    } catch (_eZoom) {}
    return 4;
  }

  function apply(layer, key) {
    if (!layer || !layer._baseGlobeMaterial) return;
    key = keyOf(key || layer._baseKey || window.__rmCountriesBaseKey || "physical");
    if (key === "blank") { removePhysicalStrips(layer); return; }
    layer._baseKey = key;
    var wantedZoom = sourceZoomFor(layer, key);
    var maxTextureSize = Number(window.__rmEarthGlobeMaxTextureSize) || 8192;
    var usePhysicalStrips = false;
    if (usePhysicalStrips) applyPhysicalStrips(layer);
    else removePhysicalStrips(layer);
    var material = layer._baseGlobeMaterial;
    var fallbackZoom = usePhysicalStrips ? 4 : wantedZoom;
    var texture = staticTexture(key, fallbackZoom, function (readyTexture) {
      if (layer._baseKey !== key) return;
      material.map = readyTexture;
      material.needsUpdate = true;
      try { if (typeof layer._render === "function") layer._render(); } catch (_eReadyRender) {}
    });
    material.map = texture;
    layer._baseGlobeMaterial.color.setHex(0xffffff);
    material.needsUpdate = true;
    try {
      layer._render();
    } catch (_eRender) {}
  }

  function bindZoomUpdates(layer) {
    var map = layer && layer._map;
    if (!map || typeof map.on !== "function" || layer.__rmEarthTextureZoomMap === map) return;
    if (layer.__rmEarthTextureZoomMap && typeof layer.__rmEarthTextureZoomMap.off === "function")
      layer.__rmEarthTextureZoomMap.off("zoomend", layer.__rmEarthTextureZoomHandler);
    layer.__rmEarthTextureZoomMap = map;
    layer.__rmEarthTextureZoomHandler = function () {
      apply(layer, layer._baseKey);
    };
    map.on("zoomend", layer.__rmEarthTextureZoomHandler);
  }

  function patch(layer) {
    if (!layer || layer.__rmEarthFastBasePatch) return !!layer;
    layer.__rmEarthFastBasePatch = true;

    var originalOnAdd = layer.onAdd;
    if (typeof originalOnAdd === "function") {
      layer.onAdd = function () {
        var result = originalOnAdd.apply(this, arguments);
        bindZoomUpdates(this);
        apply(this, this._baseKey);
        try { updateDetailedTerrain(this); } catch (_eTerrainAdd) {}
        return result;
      };
    }

    var originalRender = layer._render;
    if (typeof originalRender === "function" && !layer.__rmTerrainRenderPatched) {
      layer.__rmTerrainRenderPatched = true;
      layer._render = function () {
        var result = originalRender.apply(this, arguments);
        try { updateDetailedTerrain(this); } catch (_eTerrainRender) {}
        return result;
      };
    }

    var originalAnimate = layer._animate;
    if (typeof originalAnimate === "function" && !layer.__rmTerrainAnimatePatched) {
      layer.__rmTerrainAnimatePatched = true;
      layer._animate = function () {
        var result = originalAnimate.apply(this, arguments);
        try { updateDetailedTerrain(this); } catch (_eTerrainUpdate) {}
        return result;
      };
    }

    var originalOnRemove = layer.onRemove;
    if (typeof originalOnRemove === "function" && !layer.__rmTerrainRemovePatched) {
      layer.__rmTerrainRemovePatched = true;
      layer.onRemove = function () {
        disposeDetailedTiles(this);
        return originalOnRemove.apply(this, arguments);
      };
    }

    var originalSetBaseKey = layer.setBaseKey;
    if (typeof originalSetBaseKey === "function") {
      layer.setBaseKey = function (key) {
        var result = originalSetBaseKey.apply(this, arguments);
        apply(this, key);
        return result;
      };
    }

    apply(layer, layer._baseKey);
    return true;
  }

  function patchKnown() {
    patch(window.layer_countries_globe);
    patch(window.layer_eez_globe);
    patch(window.layer_earth_globe);
  }

  function wrapFactory(name) {
    var factory = window[name];
    if (typeof factory !== "function" || factory.__rmEarthFastFactoryPatched) return;
    function wrapped() {
      var layer = factory.apply(this, arguments);
      patch(layer);
      return layer;
    }
    wrapped.__rmEarthFastFactoryPatched = true;
    window[name] = wrapped;
  }

  function install() {
    patchKnown();
    wrapFactory("__rmCreateCountriesGlobeLayer");
    wrapFactory("rmInit_countries_globe");
    wrapFactory("rmInit_eez_globe");
    wrapFactory("rmInit_earth_globe");
  }

  install();
  var installAttempts = 0;
  var installTimer = setInterval(function () {
    install();
    installAttempts++;
    var done = ["__rmCreateCountriesGlobeLayer", "rmInit_countries_globe", "rmInit_eez_globe"].every(function (n) {
      var f = window[n];
      return typeof f === "function" && f.__rmEarthFastFactoryPatched;
    });
    if (done || installAttempts > 120) clearInterval(installTimer);
  }, 500);
})();
/* ===== moon.globe.fast.js ===== */
(function () {
  "use strict";

  if (window.__rmMoonGlobeFastPatched) return;
  window.__rmMoonGlobeFastPatched = true;

  var originalInit = window.rmInit_moon_globe;
  if (typeof originalInit !== "function") return;

  var shared = null;

  function makeStaticTexture() {
    if (shared) return shared;

    var canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    var context = canvas.getContext("2d");
    context.fillStyle = "#050505";
    context.fillRect(0, 0, canvas.width, canvas.height);

    var texture = new THREE.CanvasTexture(canvas);
    try {
      texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
    } catch (_eColor) {}
    texture.wrapS = THREE.RepeatWrapping;
    texture.offset.x = 0.25;
    texture.anisotropy = 16;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    shared = {
      canvas: canvas,
      context: context,
      texture: texture,
      previewStarted: false,
      previewReady: false,
      detailRequested: false,
      detailStarted: false,
    };
    return shared;
  }

  function drawImage(state, image, width, height) {
    state.canvas.width = width;
    state.canvas.height = height;
    state.context = state.canvas.getContext("2d");
    state.context.drawImage(image, 0, 0, width, height);
    state.texture.needsUpdate = true;
  }

  function startDetailLoad(state) {
    if (!state.detailRequested || !state.previewReady || state.detailStarted) return;
    state.detailStarted = true;
    setTimeout(function () {
      var detail = new Image();
      detail.decoding = "async";
      detail.onload = function () {
        try {
          drawImage(state, detail, 4096, 2048);
        } catch (_eDetail) {}
      };
      detail.src = "/images/moon/globe-4096.webp";
    }, 1200);
  }

  function startProgressiveLoad(withDetail) {
    var state = makeStaticTexture();
    if (withDetail) state.detailRequested = true;
    if (state.previewStarted) {
      startDetailLoad(state);
      return state.texture;
    }
    state.previewStarted = true;

    var preview = new Image();
    preview.decoding = "async";
    preview.onload = function () {
      try {
        drawImage(state, preview, 2048, 1024);
      } catch (_ePreview) {}
      state.previewReady = true;
      startDetailLoad(state);
    };
    preview.src = "/images/moon/globe-2048.webp";
    return state.texture;
  }

  window.rmInit_moon_globe = function () {
    var layer = originalInit.apply(this, arguments);
    if (!layer || layer.__rmFastMoonTexturePatched) return layer;
    layer.__rmFastMoonTexturePatched = true;

    var originalOnAdd = layer.onAdd;
    layer.onAdd = function () {
      var OriginalSphereGeometry = THREE.SphereGeometry;
      var OriginalWebGLRenderer = THREE.WebGLRenderer;
      var lightweight = !!(
        (window.matchMedia && window.matchMedia("(max-width: 900px), (pointer: coarse)").matches) ||
        (navigator.deviceMemory && navigator.deviceMemory <= 4)
      );
      window.__rmMoonGlobeStaticTexture = startProgressiveLoad(!lightweight);

      THREE.SphereGeometry = function (radius) {
        return new OriginalSphereGeometry(radius, lightweight ? 72 : 144, lightweight ? 54 : 108);
      };
      THREE.SphereGeometry.prototype = OriginalSphereGeometry.prototype;

      THREE.WebGLRenderer = function (options) {
        options = Object.assign({}, options || {}, { antialias: !lightweight });
        var renderer = new OriginalWebGLRenderer(options);
        if (lightweight) {
          var setPixelRatio = renderer.setPixelRatio.bind(renderer);
          renderer.setPixelRatio = function (ratio) {
            return setPixelRatio(Math.min(Number(ratio) || 1, 1));
          };
        }
        return renderer;
      };
      THREE.WebGLRenderer.prototype = OriginalWebGLRenderer.prototype;

      try {
        return originalOnAdd.apply(this, arguments);
      } finally {
        THREE.SphereGeometry = OriginalSphereGeometry;
        THREE.WebGLRenderer = OriginalWebGLRenderer;
        try {
          delete window.__rmMoonGlobeStaticTexture;
        } catch (_eStaticTexture) {
          window.__rmMoonGlobeStaticTexture = null;
        }
        this._textureZoom = 4;
        this._applyTextureForView = function () {};
      }
    };

    return layer;
  };

  function warmPreview(event) {
    try {
      var path = String(location.pathname || "").toLowerCase();
      var current = String((event && event.name) || window.__rmLastBasemapName || "");
      if (path === "/moon" || path.indexOf("/moon/") === 0 || current === "Moon") startProgressiveLoad(false);
    } catch (_eWarm) {}
  }
  try {
    setTimeout(warmPreview, 0);
  } catch (_eWarm0) {}
  try {
    window.map && map.on && map.on("baselayerchange", warmPreview);
  } catch (_eWarmMap) {}
})();

/* ===== mars.basemap.external.js ===== */
(function () {
  "use strict";

  if (window.__rmMarsExternalBasemapPatched) return;
  window.__rmMarsExternalBasemapPatched = true;

  var externalRoot =
    "https://cartocdn-gusc.global.ssl.fastly.net/opmbuilder/api/v1/map/named/opm-mars-basemap-v0-2/all/";

  /* The minified Mars globe loader still asks for /tiles/mars/z/x/y.png.
     Redirect only those image requests so both the flat map and globe avoid
     the rawmaps tile server. */
  try {
    var imagePrototype = window.HTMLImageElement && window.HTMLImageElement.prototype;
    var sourceDescriptor = imagePrototype && Object.getOwnPropertyDescriptor(imagePrototype, "src");
    if (sourceDescriptor && sourceDescriptor.get && sourceDescriptor.set && !imagePrototype.__rmMarsSourcePatched) {
      Object.defineProperty(imagePrototype, "src", {
        configurable: sourceDescriptor.configurable,
        enumerable: sourceDescriptor.enumerable,
        get: sourceDescriptor.get,
        set: function (value) {
          var source = String(value || "");
          var match = source.match(/^\/tiles\/mars\/(\d+)\/(\d+)\/(\d+)\.png(?:[?#].*)?$/);
          if (match) source = externalRoot + match[1] + "/" + match[2] + "/" + match[3] + ".png";
          sourceDescriptor.set.call(this, source);
        },
      });
      imagePrototype.__rmMarsSourcePatched = true;
    }
  } catch (_imagePatchError) {}

})();

/* ===== mars.globe.fast.js ===== */
(function () {
  "use strict";

  if (window.__rmMarsGlobeFastPatched) return;
  window.__rmMarsGlobeFastPatched = true;

  var originalInit = window.rmInit_mars_globe;
  if (typeof originalInit !== "function") return;

  var shared = null;

  function makeStaticTexture() {
    if (shared) return shared;

    var canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    var context = canvas.getContext("2d");
    context.fillStyle = "#050505";
    context.fillRect(0, 0, canvas.width, canvas.height);

    var texture = new THREE.CanvasTexture(canvas);
    try {
      texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
    } catch (_eColor) {}
    texture.wrapS = THREE.RepeatWrapping;
    texture.offset.x = 0.25;
    texture.anisotropy = 16;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    shared = {
      canvas: canvas,
      context: context,
      texture: texture,
      previewStarted: false,
      previewReady: false,
      detailRequested: false,
      detailStarted: false,
    };
    return shared;
  }

  function drawImage(state, image, width, height) {
    state.canvas.width = width;
    state.canvas.height = height;
    state.context = state.canvas.getContext("2d");
    state.context.drawImage(image, 0, 0, width, height);
    state.texture.needsUpdate = true;
  }

  function startDetailLoad(state) {
    if (!state.detailRequested || !state.previewReady || state.detailStarted) return;
    state.detailStarted = true;
    setTimeout(function () {
      var detail = new Image();
      detail.decoding = "async";
      detail.onload = function () {
        try {
          drawImage(state, detail, 4096, 2048);
        } catch (_eDetail) {}
      };
      detail.src = "/images/mars/globe-4096.webp";
    }, 1200);
  }

  function startProgressiveLoad(withDetail) {
    var state = makeStaticTexture();
    if (withDetail) state.detailRequested = true;
    if (state.previewStarted) {
      startDetailLoad(state);
      return state.texture;
    }
    state.previewStarted = true;

    var preview = new Image();
    preview.decoding = "async";
    preview.onload = function () {
      try {
        drawImage(state, preview, 2048, 1024);
      } catch (_ePreview) {}
      state.previewReady = true;
      startDetailLoad(state);
    };
    preview.src = "/images/mars/globe-2048.webp";
    return state.texture;
  }

  window.rmInit_mars_globe = function () {
    var layer = originalInit.apply(this, arguments);
    if (!layer || layer.__rmFastMarsTexturePatched) return layer;
    layer.__rmFastMarsTexturePatched = true;

    var originalOnAdd = layer.onAdd;
    layer.onAdd = function () {
      var OriginalSphereGeometry = THREE.SphereGeometry;
      var OriginalWebGLRenderer = THREE.WebGLRenderer;
      var lightweight = !!(
        (window.matchMedia && window.matchMedia("(max-width: 900px), (pointer: coarse)").matches) ||
        (navigator.deviceMemory && navigator.deviceMemory <= 4)
      );
      window.__rmMarsGlobeStaticTexture = startProgressiveLoad(!lightweight);

      THREE.SphereGeometry = function (radius) {
        return new OriginalSphereGeometry(radius, lightweight ? 72 : 144, lightweight ? 54 : 108);
      };
      THREE.SphereGeometry.prototype = OriginalSphereGeometry.prototype;

      THREE.WebGLRenderer = function (options) {
        options = Object.assign({}, options || {}, { antialias: !lightweight });
        var renderer = new OriginalWebGLRenderer(options);
        if (lightweight) {
          var setPixelRatio = renderer.setPixelRatio.bind(renderer);
          renderer.setPixelRatio = function (ratio) {
            return setPixelRatio(Math.min(Number(ratio) || 1, 1));
          };
        }
        return renderer;
      };
      THREE.WebGLRenderer.prototype = OriginalWebGLRenderer.prototype;

      try {
        return originalOnAdd.apply(this, arguments);
      } finally {
        THREE.SphereGeometry = OriginalSphereGeometry;
        THREE.WebGLRenderer = OriginalWebGLRenderer;
        try {
          delete window.__rmMarsGlobeStaticTexture;
        } catch (_eStaticTexture) {
          window.__rmMarsGlobeStaticTexture = null;
        }
        this._textureZoom = 4;
        this._applyTextureForView = function () {};
      }
    };

    return layer;
  };

  function warmPreview(event) {
    try {
      var path = String(location.pathname || "").toLowerCase();
      var current = String((event && event.name) || window.__rmLastBasemapName || "");
      if (path === "/mars" || path.indexOf("/mars/") === 0 || current === "Mars") startProgressiveLoad(false);
    } catch (_eWarm) {}
  }
  try {
    setTimeout(warmPreview, 0);
  } catch (_eWarm0) {}
  try {
    window.map && map.on && map.on("baselayerchange", warmPreview);
  } catch (_eWarmMap) {}
})();
