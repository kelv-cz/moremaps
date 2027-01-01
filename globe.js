/* Rawmaps globe bundle: Earth, Moon and Mars helpers */

/* ===== earth.globe.fast.js ===== */
(function () {
  "use strict";

  if (window.__rmEarthGlobeFastPatched) return;
  window.__rmEarthGlobeFastPatched = true;

  var originalMakeTexture = window.rmEarthGlobeMakeTexture;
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
  var detailedTiles = { generation: 0, tiles: new Map(), layer: null, checkHorizon: false, stamp: "", timer: 0, pending: null, lastCheck: 0 };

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
          cancelTileImage(tile.image);
          cancelTileImage(tile.background);
        }
      });
      if (layer) {
        layer.__rmTerrainTileMeshes = null;
        layer.__rmGlobeTilesDirty = true;
      }
      detailedTiles.tiles.clear();
      detailedTiles.layer = null;
      detailedTiles.stamp = "";
    }
  }

  // Detailed tiles share a 4 x 4 grid. Keep the coordinate tables for a
  // single zoom and orientation; the GPU attributes are owned per mesh.
  var terrainGrid;
  function makeTerrainGrid(z, segments, offset) {
    var stride = segments + 1, uv = new Float32Array(stride * stride * 2);
    var index = new Uint16Array(segments * segments * 6);
    for (var r = 0, i = 0, j = 0; r < stride; r++) {
      for (var c = 0; c < stride; c++) {
        uv[i++] = c / segments; uv[i++] = 1 - r / segments;
        if (r === segments || c === segments) continue;
        var a = r * stride + c, b = a + stride;
        index[j++] = a; index[j++] = b; index[j++] = a + 1;
        index[j++] = b; index[j++] = b + 1; index[j++] = a + 1;
      }
    }
    return { z: z, segments: segments, offset: offset, uv: uv, index: index,
      rows: new Map(), columns: new Map() };
  }

  function terrainGeometry(x, y, z, segments, longitudeOffset) {
    var grid = terrainGrid, stride = segments + 1;
    if (!grid || grid.z !== z || grid.offset !== longitudeOffset || grid.segments !== segments) {
      grid = terrainGrid = makeTerrainGrid(z, segments, longitudeOffset);
    }
    var size = 360 / Math.pow(2, z), radius = z >= 8 ? 1 : 1.0015;
    var row = grid.rows.get(y), column = grid.columns.get(x);
    if (!row) {
      if (grid.rows.size >= 64) grid.rows.clear();
      row = new Float64Array(2 * stride);
      for (var r = 0; r < stride; r++) {
        var mercY = -180 + y * size + size * r / segments;
        var theta = Math.PI / 2 - Math.atan(Math.sinh(-mercY * Math.PI / 180));
        row[2*r] = Math.sin(theta); row[2*r+1] = Math.cos(theta) * radius;
      }
      grid.rows.set(y, row);
    }
    if (!column) {
      if (grid.columns.size >= 64) grid.columns.clear();
      column = new Float64Array(2 * stride);
      for (var c = 0; c < stride; c++) {
        var lon = (-180 + x * size + longitudeOffset + size * c / segments + 180) * Math.PI / 180;
        column[2*c] = -Math.cos(lon); column[2*c+1] = Math.sin(lon);
      }
      grid.columns.set(x, column);
    }
    var positions = new Float32Array(stride * stride * 3);
    for (var r = 0, i = 0; r < stride; r++) {
      for (var c = 0; c < stride; c++) {
        positions[i++] = column[2*c] * row[2*r] * radius;
        positions[i++] = row[2*r+1];
        positions[i++] = column[2*c+1] * row[2*r] * radius;
      }
    }
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(grid.uv, 2));
    geometry.setIndex(new THREE.Uint16BufferAttribute(grid.index, 1));
    return geometry;
  }

  // The Basic Map overview can have hundreds of tiles behind the horizon.
  // Test the actual triangle planes, including the raised tile radius. Keep
  // the images and meshes ready for rotation, just skip back-facing draws.
  function tilePlanes(geometry) {
    var p = geometry.attributes.position.array, indices = geometry.index.array;
    var planes = new Float64Array(indices.length / 3 * 4);
    var spread = 0, minimum = Infinity;
    for (var i = 0, j = 0; i < indices.length; i += 3) {
      var a = 3 * indices[i], b = 3 * indices[i+1], c = 3 * indices[i+2];
      var bx = p[b]-p[a], by = p[b+1]-p[a+1], bz = p[b+2]-p[a+2];
      var cx = p[c]-p[a], cy = p[c+1]-p[a+1], cz = p[c+2]-p[a+2];
      var nx = by*cz-bz*cy, ny = bz*cx-bx*cz, nz = bx*cy-by*cx;
      var inv = 1 / (Math.sqrt(nx*nx + ny*ny + nz*nz) || 1);
      nx *= inv; ny *= inv; nz *= inv;
      var d = nx*p[a] + ny*p[a+1] + nz*p[a+2] - .0001;
      planes[j++] = nx; planes[j++] = ny; planes[j++] = nz; planes[j++] = d;
      var dx = nx-planes[0], dy = ny-planes[1], dz = nz-planes[2];
      spread = Math.max(spread, dx*dx + dy*dy + dz*dz);
      minimum = Math.min(minimum, d);
    }
    planes.spread = Math.sqrt(spread);
    planes.minimum = minimum;
    return planes;
  }

  function facesEye(planes, eye, distance) {
    var x = eye.x, y = eye.y, z = eye.z;
    var dot = planes[0]*x + planes[1]*y + planes[2]*z;
    if (dot >= planes[3]) return true;
    // The dot product for any other triangle differs by at most
    // |eye| * |normal - firstNormal|. Only reject provably hidden tiles.
    if (dot + distance * planes.spread < planes.minimum - 1e-8) return false;
    for (var i = 4; i < planes.length; i += 4) {
      if (planes[i]*x + planes[i+1]*y + planes[i+2]*z >= planes[i+3]) return true;
    }
    return false;
  }

  var overviewScenes = new WeakSet();
  function bindOverviewCulling(layer) {
    var scene = layer._scene;
    if (!scene || overviewScenes.has(scene)) return;
    overviewScenes.add(scene);
    var previous = scene.onBeforeRender, eye = new THREE.Vector3();
    scene.onBeforeRender = function (renderer, currentScene, camera) {
      if (previous) previous.apply(this, arguments);
      if (!detailedTiles.checkHorizon || detailedTiles.layer !== layer || !layer._group) return;
      // Three has updated the group and camera matrices for this frame.
      layer._group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
      var distance = eye.length();
      detailedTiles.tiles.forEach(function (entry) {
        if (entry.planes) entry.mesh.visible = !camera.isPerspectiveCamera || facesEye(entry.planes, eye, distance);
      });
    };
  }

  // Rotating the globe changes the local coordinates, but the intersections
  // with the unit sphere in camera space stay fixed until the lens moves.
  var lastTerrainRays;
  function terrainRays(d, aspect, tanV, overview) {
    var last = lastTerrainRays;
    if (last && last.d === d && last.aspect === aspect && last.tanV === tanV && last.overview === overview) return last.points;
    var points = [];
    function addRay(nx, ny) {
      var dx = nx * aspect * tanV, dy = ny * tanV, dz = -1, inv = 1 / Math.hypot(dx, dy, dz);
      dx *= inv; dy *= inv; dz *= inv;
      var b = d * dz, disc = b * b - (d * d - 1);
      if (disc < 0) return;
      var t = -b - Math.sqrt(disc);
      if (t <= 0) return;
      points.push(dx * t, dy * t, d + dz * t);
    }
    // The center defines the longitude wrap. Corners need only one sample.
    addRay(0, 0);
    for (var i = 0; i <= 12; i++) {
      var u = -1 + i / 6;
      addRay(u, -1); addRay(u, 1);
      if (i > 0 && i < 12) { addRay(-1, u); addRay(1, u); }
    }
    // At overview zooms the globe can lie entirely inside the viewport.
    // Sample its visible interior and limb, not just the viewport perimeter.
    if (overview) {
      for (var gy = 1; gy < 12; gy++) for (var gx = 1; gx < 12; gx++)
        if (gx !== 6 || gy !== 6) addRay(-1 + gx / 6, -1 + gy / 6);
      var limb = 0.999 / (Math.sqrt(d * d - 1) * tanV);
      for (var k = 0; k < 48; k++) {
        var angle = k * Math.PI / 24;
        var nx = limb * Math.cos(angle) / aspect, ny = limb * Math.sin(angle);
        if (Math.abs(nx) <= 1 && Math.abs(ny) <= 1) addRay(nx, ny);
      }
    }
    lastTerrainRays = { d: d, aspect: aspect, tanV: tanV, overview: overview, points: points };
    return points;
  }

  // A leaning camera sees a wedge of land up to the horizon.
  function leaningTiles(layer, zoom) {
    var n = Math.pow(2, zoom), hits = window.rmEarthMountains.hits(layer), found = new Map();
    for (var i = 0; i < hits.length; i += 2) {
      var lat = Math.max(-85.05, Math.min(85.05, hits[i+1] * 180 - 90)) * Math.PI / 180;
      var x = Math.min(n - 1, Math.floor(hits[i] * n));
      var y = Math.max(0, Math.min(n - 1, Math.floor((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2 * n)));
      found.set(y * n + x, { z: zoom, x: x, y: y });
    }
    var tiles = found.size > (zoom === 5 ? 1024 : 120) ? [] : Array.from(found.values());
    return { tiles: tiles, center: tiles[0] || { x: 0, y: 0 } };
  }

  function visibleTerrainTiles(layer, zoom) {
    var camera = layer._camera, d = Number(camera && camera.position.z) || 3.1;
    if (!camera || !layer._group || !isFinite(d)) return { tiles: [], center: { x: 0, y: 0 } };
    var aspect = Math.max(.5, Number(camera.aspect) || 1), tanV = Math.tan((Number(camera.fov) || 38) * Math.PI / 360);
    if (layer._baseGlobeMaterial && window.rmEarthMountains?.leaning(layer)) return leaningTiles(layer, zoom);
    var points = terrainRays(d, aspect, tanV, layer._baseKey === "osm" && d > 1.875);
    if (!points.length) return { tiles: [], center: { x: 0, y: 0 } };
    var n = Math.pow(2, zoom), q = layer._group.quaternion && layer._group.quaternion.clone().conjugate();
    var longitudeOffset = layer._baseGlobeMaterial ? -180 : 90;
    var p = new THREE.Vector3(), centerTile, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = 0; i < points.length; i += 3) {
      p.set(points[i], points[i+1], points[i+2]);
      if (q) p.applyQuaternion(q);
      var lat = Math.asin(Math.max(-.999999, Math.min(.999999, p.y))) * 180 / Math.PI;
      var lon = Math.atan2(p.z, -p.x) * 180 / Math.PI;
      var sourceLon = lon - longitudeOffset;
      var fx = ((sourceLon + 180) / 360 * n + n) % n;
      var fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
      if (i === 0) centerTile = { x: Math.max(0, Math.min(n - 1, Math.floor(fx))), y: Math.max(0, Math.min(n - 1, Math.floor(fy))) };
      var x = centerTile.x + ((fx - centerTile.x + 1.5 * n) % n) - n / 2;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, fy); y1 = Math.max(y1, fy);
    }
    x0 = Math.floor(x0); x1 = Math.floor(x1);
    y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(n - 1, Math.floor(y1));
    var out = [];
    var count = (x1 - x0 + 1) * (y1 - y0 + 1);
    // The same regional artwork is visible on the whole overview globe.
    var overviewBasic=layer._baseKey==='osm'&&zoom===5&&d>1.875;
    if (count > (overviewBasic?1024:120) || y1 < y0) return { tiles: out, center: centerTile };
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) out.push({ z: zoom, x: (x + n) % n, y: y });
    }
    return { tiles: out, center: centerTile };
  }

  var globeTilesRoot = "/tiles/globe-bases-20261208/";
  var globeTileSources = {
    osm: { max: 19, local: "/tiles/osm-globe-mid-20261207/", detail: "https://tile.openstreetmap.org/" },
    // Own colours and relief up to zoom 7, OpenTopoMap from zoom 8.
    physical: { max: 17, localMax: 7, local: "/tiles/earth/", relief: "/tiles/earth_hs/", version: "?v=20261230-1", detail: "https://a.tile.opentopomap.org/" },
    photo: { max: 19, detailUrl: function (tile) {
      return "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + tile.z + "/" + tile.y + "/" + tile.x;
    } },
    night: { max: 8 },
    dark: { max: 7 },
    light: { max: 7, local: globeTilesRoot + "dark/" },
    rail: { max: 19, local: "/tiles/rail-native-20261208/", detail: "https://tiles.openrailwaymap.org/standard/", background: "dark" },
    weather: { max: 8, detailUrl: function (tile) {
      return rmWeatherMapUrl(tile.z, tile.x, tile.y);
    }, background: "osm" },
    macrostrat: { max: 19, local: "/tiles/geology-native-20261208/", detail: "https://tiles.macrostrat.org/carto/", transparent: true },
    soilgrids: { max: 12, local: "/tiles/soil-native-20261208/", detailUrl: function (tile) {
      return rmSoilgridsWmsTileUrl(tile.z, tile.x, tile.y);
    } },
    koppen: { max: 7 }
  };
  window.rmEarthGlobeHasDetailedTiles = function (base) {
    return Object.prototype.hasOwnProperty.call(globeTileSources, base);
  };

  var osmCredit = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  var globeCredits = {
    osm: osmCredit,
    physical: osmCredit + ' | SRTM | © <a href="https://opentopomap.org/">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</a>)',
    photo: 'Imagery: <a href="https://www.esri.com/">Esri World Imagery</a>',
    night: 'Night lights: <a href="https://earthobservatory.nasa.gov/">NASA Earth Observatory</a>',
    light: osmCredit + ' | <a href="https://protomaps.com/">Protomaps</a> / <a href="https://carto.com/attributions">CARTO</a>',
    dark: osmCredit + ' | <a href="https://protomaps.com/">Protomaps</a> / <a href="https://carto.com/attributions">CARTO</a>',
    rail: osmCredit + ' | Natural Earth | <a href="https://www.openrailwaymap.org/">OpenRailwayMap</a> (<a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA</a>)',
    weather: 'Temperature preview (static)',
    "weather-live": 'Temperature: <a href="https://www.weatherapi.com/">WeatherAPI.com</a>',
    macrostrat: 'Geology: <a href="https://macrostrat.org/">Macrostrat</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
    soilgrids: 'Soil data: <a href="https://www.isric.org/explore/soilgrids/">ISRIC SoilGrids</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
    koppen: 'Climate data: <a href="https://www.gloh2o.org/koppen/">GloH2O / Beck et al. (2023)</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)'
  };

  function updateGlobeBasemapAttribution(layer, base) {
    if (base === "weather" && layer._zoom <= 1.475 &&
        layer.__rmTerrainTileMeshes?.some(function (entry) { return entry.live && entry.mesh; })) {
      base = "weather-live";
    }
    if (layer.__rmGlobeBasemapAttribution?.dataset.base === String(base) &&
        layer.__rmGlobeBasemapAttribution.isConnected) return;
    if (layer.__rmGlobeBasemapAttribution) {
      layer.__rmGlobeBasemapAttribution.remove();
      layer.__rmGlobeBasemapAttribution = null;
    }
    var attribution = globeCredits[base] && document.querySelector("#map .mm-control-attribution");
    if (attribution) {
      var credit = document.createElement("span");
      credit.dataset.base = base;
      credit.innerHTML = " | " + globeCredits[base];
      attribution.appendChild(credit);
      layer.__rmGlobeBasemapAttribution = credit;
    }
  }

  function cancelTileImage(image) {
    if (!image) return;
    image.onload = image.onerror = null;
    image.removeAttribute("src");
  }

  let iceScratch=null;
  // The Basic Map overview tiles bake a pale green tint into northeast
  // Greenland at some scales. Match the surrounding ice as each tile loads.
  window.rmBasicGlobeIceTile = function(image,z,x,y) {
    if (!image || z>9) return image;
    const n=2**z, w=image.width, h=image.height;
    const row=lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*n/2;
    const left=Math.max(0,Math.floor(((180-65)/360*n-x)*w));
    const right=Math.min(w,Math.ceil(((180-10)/360*n-x)*w));
    const top=Math.max(0,Math.floor((row(84)-y)*h));
    const bottom=Math.min(h,Math.ceil((row(70)-y)*h));
    if (left>=right || top>=bottom) return image;
    // Read only the Greenland part, from memory: reading back from the graphics
    // card stalls the page for every tile.
    iceScratch=iceScratch||document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    if (!iceScratch) return image;
    iceScratch.canvas.width=right-left;iceScratch.canvas.height=bottom-top;
    let region;
    try {
      iceScratch.drawImage(image,left,top,right-left,bottom-top,0,0,right-left,bottom-top);
      region=iceScratch.getImageData(0,0,right-left,bottom-top);
    } catch(e){return image;}
    const pixels=region.data;
    let changed=false;
    for(let i=0;i<pixels.length;i+=4){
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      // Include antialiased transitions to white, leave water and labels intact.
      if(r<185 || g<201 || b<166 || g-r<2 || g-b<4)continue;
      const tint=Math.min(1,(g-b)/33);
      if(Math.abs(g-r-16*tint)>9 || Math.abs(g-253+24*tint)>18 || g-b>45)continue;
      pixels[i]=pixels[i+1]=Math.min(255,g+24*tint);
      pixels[i+2]=pixels[i]-2;
      changed=true;
    }
    if(!changed)return image;
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    if (!ctx) return image;
    ctx.drawImage(image,0,0);
    ctx.putImageData(region,left,top);
    return canvas;
  };

  // A nonempty view is a complete rectangle in row-major order. Its
  // origin, row count and total size also identify wrapped rectangles.
  function terrainStamp(source, tiles) {
    var first = tiles[0], last = tiles[tiles.length - 1];
    return source + "/" + first.z + "/" + first.x + "/" + first.y + "/" + last.y + "/" + tiles.length;
  }

  // On the first load the overview texture already shows the map. Let the
  // country borders and names through before hundreds of sharper tiles.
  var bordersSince = 0;
  function bordersFirst() {
    if (window.__rmCountriesDataReady) return false;
    bordersSince = bordersSince || performance.now();
    return performance.now() - bordersSince < 8000;
  }

  function updateGlobeTiles(layer) {
    var base = layer._baseKey;
    var profile = window.rmEarthGlobeHasDetailedTiles(base) ? globeTileSources[base] : null;
    updateGlobeBasemapAttribution(layer, layer._container ? base : false);
    if (bordersFirst()) return;
    var camera = layer._camera;
    // The one picture of the Earth is enough until a closer view needs clearly
    // more pixels around the equator than it has.
    var picture = base === "osm" && window.rmEarthPicture;
    if (picture && !picture.failed && camera && layer._container && layer._renderer) {
      var around = 2 * Math.PI * layer._container.clientHeight * layer._renderer.getPixelRatio() /
        (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(.000001, camera.position.z - 1));
      if (around > 2048 && !picture.sharpAsked) {
        (window.rmAfterTail || function (run) { run(); })(function () {
          picture.sharpen(function () { layer.__rmGlobeTilesDirty = true; });
        });
      }
      if (around < (detailedTiles.layer === layer ? 4700 : 5500)) {
        if (detailedTiles.layer === layer) disposeDetailedTiles(layer);
        return;
      }
    }
    // Use the identical regional z5 artwork from URL z2 onward.
    // Other basemaps retain their established detail thresholds.
    if (!camera || !layer._group || !profile || (base==="osm"?rmEarthGlobeStateToZoom(layer._zoom)<2:layer._zoom > (base === "rail" ? 2.225 : 1.875))) {
      if (detailedTiles.layer === layer) disposeDetailedTiles(layer);
      return;
    }
    var now = performance.now();
    if (detailedTiles.layer === layer && now - detailedTiles.lastCheck < 150) return;
    detailedTiles.lastCheck = now;
    // At the viewport center, a Mercator radian projects to cos(latitude)
    // globe radians. Convert that screen scale to the nearest 256 px XYZ zoom.
    var distance = camera.position.z - 1;
    var focal = layer._container.clientHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
    var cosLat = Math.max(0.087, Math.abs(Math.cos(layer._rotX)));
    // Tile resolution follows projected pixels, independently of the shared camera zoom.
    var projectedZoom=Math.round(Math.log2(2*Math.PI*focal*cosLat/(256*Math.max(.000001,distance))));
    var basicZoom=base==="osm"?Math.max(0,Math.min(profile.max,projectedZoom)):null;
    var useLocalTiles = base==="osm"?basicZoom<=5:layer._zoom > 1.475;
    var maxTileZoom = useLocalTiles ? Math.min(5, profile.max) : profile.max;
    var zoom = base==="osm"?Math.max(5,Math.min(profile.max,basicZoom)):Math.max(4, Math.min(maxTileZoom, Math.round(Math.log2(2 * Math.PI * focal * cosLat / (256 * distance)))));
    var tileViewKey=[window.rmEarthMountains?.leaning(layer)?layer.__rmRig?.userData.key:'',base,zoom,basicZoom,layer._rotX,layer._rotY,camera.position.z,camera.fov,camera.aspect,layer._container.clientWidth,layer._container.clientHeight,base==="weather"?rmWeatherMapTime():""].join("|");
    if(detailedTiles.layer===layer&&detailedTiles.stamp&&layer.__rmTerrainViewKey===tileViewKey)return;
    var view = visibleTerrainTiles(layer, zoom);
    while (!view.tiles.length && zoom > (base==="osm"?5:4)) view = visibleTerrainTiles(layer, --zoom);
    if (!view.tiles.length) {
      if (detailedTiles.layer === layer) disposeDetailedTiles(layer);
      return;
    }
    if (detailedTiles.layer !== layer) {
      disposeDetailedTiles(detailedTiles.layer);
      detailedTiles.layer = layer;
    }
    var local = profile.localMax ? zoom <= profile.localMax : useLocalTiles || !profile.detail && !profile.detailUrl;
    var source = base + (local ? "-local" : base === "weather" ? "-" + rmWeatherMapTime() : "-detail");
    var stamp = terrainStamp(source, view.tiles);
    if (stamp === detailedTiles.stamp && !(base==='osm'&&basicZoom>=5&&Array.from(detailedTiles.tiles.values()).some(e=>e.failed))) {layer.__rmTerrainViewKey=tileViewKey;return;}
    detailedTiles.stamp = stamp;
    layer.__rmTerrainViewKey=tileViewKey;
    detailedTiles.checkHorizon = base === "osm" && zoom === 5;
    var wanted = new Set();
    view.tiles.forEach(function (tile) {
      wanted.add(source + "/" + tile.z + "/" + tile.x + "/" + tile.y);
    });
    var cache = detailedTiles.tiles;
    var geometryLongitudeOffset = layer._baseGlobeMaterial ? 0 : 90;
    cache.forEach(function (entry, key) {
      if (wanted.has(key) && !(base==='osm'&&basicZoom>=5&&entry.failed)) return;
      if (entry.mesh) {
        layer._group.remove(entry.mesh);
        entry.mesh.geometry.dispose();
        entry.mesh.material.map.dispose();
        entry.mesh.material.dispose();
      } else {
        cancelTileImage(entry.image);
        cancelTileImage(entry.background);
        cancelTileImage(entry.relief);
      }
      cache.delete(key);
    });
    view.tiles.forEach(function (tile) {
      var path = tile.z + "/" + tile.x + "/" + tile.y;
      var key = source + "/" + path;
      if (cache.has(key)) return;
      var image = new Image();
      var entry = { image: image, mesh: null, live: !local, z:tile.z, x:tile.x, y:tile.y };
      cache.set(key, entry);
      image.crossOrigin = "anonymous";
      image.decoding = "async";
      var overlayReady = false;
      var backgroundReady = false;
      var reliefReady = false;
      var backgroundZoom = Math.min(tile.z, profile.background === "dark" ? globeTileSources.dark.max : 5);
      var factor = 2 ** (tile.z - backgroundZoom);

      function installTile() {
        if (detailedTiles.layer !== layer || cache.get(key) !== entry || layer._baseKey !== base ||
            !overlayReady || entry.background && !backgroundReady || entry.relief && !reliefReady) return;
        var pixels = base==="osm" ? window.rmBasicGlobeIceTile(image,tile.z,tile.x,tile.y) : image;
        if(base==="light"){pixels=document.createElement("canvas");pixels.width=image.width;pixels.height=image.height;var lightCtx=pixels.getContext("2d");lightCtx.filter="invert(1) grayscale(1) brightness(1.05)";lightCtx.drawImage(image,0,0);}
        if (entry.relief) {
          pixels = document.createElement("canvas");
          pixels.width = image.width;
          pixels.height = image.height;
          var shade = pixels.getContext("2d");
          shade.drawImage(image, 0, 0);
          shade.globalCompositeOperation = "multiply";
          shade.drawImage(entry.relief, 0, 0, pixels.width, pixels.height);
        }
        if (entry.background) {
          pixels = document.createElement("canvas");
          pixels.width = pixels.height = Math.min(512, image.width);
          var ctx = pixels.getContext("2d");
          var size = entry.background.width / factor;
          var x = (tile.x % factor) * size;
          var y = (tile.y % factor) * size;
          ctx.drawImage(entry.background, x, y, size, size, 0, 0, pixels.width, pixels.height);
          ctx.drawImage(image, 0, 0, pixels.width, pixels.height);
        }
        var texture = new THREE.Texture(pixels);
        texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
        texture.anisotropy = 8;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        var material = new THREE.MeshBasicMaterial({ map: texture, transparent: !local && !!profile.transparent, depthTest: false, depthWrite: false });
        var mesh = new THREE.Mesh(terrainGeometry(tile.x, tile.y, tile.z, 4, geometryLongitudeOffset), material);
        mesh.renderOrder = 0.5;
        mesh.raycast = function () {};
        mesh.matrixAutoUpdate = false; // Tile vertices are already in group space.
        if (base === "osm" && tile.z === 5) entry.planes = tilePlanes(mesh.geometry);
        layer._group.add(mesh);
        entry.mesh = mesh;
        layer.__rmGlobeTilesDirty = true;
      }
      image.onload = function () {
        overlayReady = true;
        installTile();
      };
      if (!local && profile.background) {
        var background = entry.background = new Image();
        background.crossOrigin = "anonymous";
        background.decoding = "async";
        background.onload = function () {
          backgroundReady = true;
          installTile();
        };
        var backgroundRoot = globeTileSources[profile.background].local || globeTilesRoot + profile.background + "/";
        background.src = backgroundRoot + backgroundZoom + "/" + Math.floor(tile.x / factor) + "/" + Math.floor(tile.y / factor) + ".webp";
      }
      if (local && profile.relief) {
        var relief = entry.relief = new Image();
        relief.crossOrigin = "anonymous";
        relief.decoding = "async";
        relief.onload = function () { reliefReady = true; installTile(); };
        // The colours are still useful on their own.
        relief.onerror = function () { entry.relief = null; installTile(); };
        relief.src = profile.relief + path + ".webp" + profile.version;
      }
      if (local && base === "osm") {
        // Only fall back for an individual visible tile absent from the local cache.
        image.onerror = function () {
          image.onerror = null;
          if (detailedTiles.layer === layer && cache.get(key) === entry && layer._baseKey === base) {
            if(basicZoom>=5) image.src = profile.detail + path + ".png";
            else entry.failed=true;
          }
        };
      }
      if (local) image.src = (profile.local || globeTilesRoot + base + "/") + path + ".webp" + (profile.version || "");
      else image.src = profile.detailUrl ? profile.detailUrl(tile) : profile.detail + path + ".png";
    });
    layer.__rmTerrainTileMeshes = Array.from(cache.values());
    layer.__rmGlobeTilesDirty = true;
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
    return /^(physical|photo|osm|night|dark|light|blank|rail|hot|weather|natgeo|openfreemap|macrostrat|openinframap|soilgrids|koppen)$/.test(value) ? value : "physical";
  }

  function staticTexture(key, sourceZoom, cb) {
    return originalMakeTexture ? originalMakeTexture(keyOf(key), sourceZoom, cb) : null;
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
    // Basic Map zoom swaps belong to the native renderer, not this legacy wrapper.
    if(key==="osm"&&typeof layer._applyBaseTexture==="function"){removePhysicalStrips(layer);layer._applyBaseTexture();return;}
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
        bindOverviewCulling(this);
        bindZoomUpdates(this);
        apply(this, this._baseKey);
        try { updateGlobeTiles(this); } catch (_eTerrainAdd) {}
        return result;
      };
    }

    var originalRender = layer._render;
    if (typeof originalRender === "function" && !layer.__rmTerrainRenderPatched) {
      layer.__rmTerrainRenderPatched = true;
      layer._render = function () {
        var result = originalRender.apply(this, arguments);
        try { updateGlobeTiles(this); } catch (_eTerrainRender) {}
        return result;
      };
    }

    var originalAnimate = layer._animate;
    if (typeof originalAnimate === "function" && !layer.__rmTerrainAnimatePatched) {
      layer.__rmTerrainAnimatePatched = true;
      layer._animate = function () {
        var result = originalAnimate.apply(this, arguments);
        try { updateGlobeTiles(this); } catch (_eTerrainUpdate) {}
        return result;
      };
    }

    var originalOnRemove = layer.onRemove;
    if (typeof originalOnRemove === "function" && !layer.__rmTerrainRemovePatched) {
      layer.__rmTerrainRemovePatched = true;
      layer.onRemove = function () {
        disposeDetailedTiles(this);
        updateGlobeBasemapAttribution(this, false);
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
