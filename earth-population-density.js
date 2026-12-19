(function () {
  'use strict';

  const key = 'population-density';
  const dataUrl = '/data/population-density-2020-grid.json';
  const bands = [
    { min: 1, hex: 0x805995 }, { min: 5, hex: 0x75a7e8 },
    { min: 10, hex: 0x4bd4dc }, { min: 50, hex: 0xb9e987 },
    { min: 100, hex: 0xffdd85 }, { min: 500, hex: 0xfa974e },
    { min: 1000, hex: 0xdc4936 }
  ];
  const radians = Math.PI / 180;
  let grid, loading, error, flatImage, scene, canvas, globe, frame = '', raf = 0;

  function bandOf(density) {
    for (let i = bands.length - 1; i >= 0; i--) {
      if (density >= bands[i].min) return bands[i];
    }
    return null;
  }

  function readGrid(data) {
    const { width, height, north, west, stepDegrees, values, nodata } = data;
    if (width !== 1440 || height !== 720 || north !== 90 || west !== -180 ||
        stepDegrees !== 0.25 || !Array.isArray(values) || values.length !== height) {
      throw new Error('Unsupported population grid');
    }
    const cells = new Uint16Array(width * height);
    values.forEach((row, y) => {
      if (!Array.isArray(row) || row.length !== width) throw new Error('Invalid population grid row');
      row.forEach((value, x) => {
        if (value != null && value !== nodata) {
          if (!Number.isInteger(value) || value < 0 || value >= 65535) throw new Error('Invalid population density');
          cells[y * width + x] = value;
        }
      });
    });
    return { width, height, step: stepDegrees, north, west, cells };
  }

  function load() {
    if (grid || loading || error) return;
    loading = fetch(dataUrl).then(response => {
      if (!response.ok) throw new Error('Population grid HTTP ' + response.status);
      return response.json();
    }).then(data => {
      grid = readGrid(data);
    }).catch(reason => {
      error = String(reason.message || reason);
      console.warn('Population Density:', reason);
    }).finally(() => { loading = null; });
  }

  function active() { return window.RMLayers.isActive(key); }

  function mapScene() {
    const map = window.map;
    if (!map) return null;
    const layers = window.rmEarthGlobeOptions?.isGlobe()
      ? [window.layer_countries_globe, window.layer_eez_globe, window.layer_earth_globe]
      : [window.layer_earth_2d];
    return layers.find(layer => layer?._container && layer._group && map.hasLayer(layer)) || null;
  }

  function flatRaster() {
    if (flatImage) return flatImage;
    const image = document.createElement('canvas');
    image.width = grid.width;
    image.height = grid.width * 2;
    const ctx = image.getContext('2d');
    const rgba = ctx.createImageData(image.width, image.height);
    for (let y = 0; y < image.height; y++) {
      const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / image.height))) / radians;
      const sourceY = Math.floor((grid.north - latitude) / grid.step);
      for (let x = 0; x < image.width; x++) {
        const band = bandOf(grid.cells[sourceY * grid.width + x]);
        if (!band) continue;
        const i = (y * image.width + x) * 4;
        rgba.data[i] = band.hex >> 16;
        rgba.data[i + 1] = (band.hex >> 8) & 255;
        rgba.data[i + 2] = band.hex & 255;
        rgba.data[i + 3] = 235;
      }
    }
    ctx.putImageData(rgba, 0, 0);
    flatImage = image;
    return image;
  }

  function drawFlat() {
    const projection = scene._earthProjection;
    const view = projection?.view();
    if (!view?.w || !view.h) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.dataset.rmVectorLayer = key;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
      scene._container.appendChild(canvas);
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(view.w * ratio), height = Math.round(view.h * ratio);
    const signature = [width, height, view.x, view.z, view.p, projection.revision].join('|');
    if (signature === frame) return;
    frame = signature;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    projection.paint(ctx, (target, w, h, r, centerX, centerZ) => {
      target.save();
      target.setTransform(view.p * r, 0, 0, view.p * r,
        (w / 2 - centerX * view.p) * r, (h / 2 - centerZ * view.p) * r);
      target.imageSmoothingEnabled = false;
      target.drawImage(flatRaster(), -180, -180, 360, 360);
      target.restore();
    });
  }

  function* globeCells(block) {
    const { width, height, cells } = grid;
    for (let row = 0; row < height; row += block) {
      for (let col = 0; col < width; col += block) {
        let peak = 0;
        for (let y = 0; y < block; y++) {
          const start = (row + y) * width + col;
          for (let x = 0; x < block; x++) peak = Math.max(peak, cells[start + x]);
        }
        if (peak) yield [row, col, peak];
      }
    }
  }

  function columns(block) {
    const THREE = window.THREE;
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const vertexColors = geometry.attributes.normal.array.map((_, i, normals) => {
      const vertex = i - i % 3;
      return normals[vertex + 1] > 0 ? 1 : normals[vertex] > 0 ? 0.77 : 0.61;
    });
    geometry.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));
    const cells = Array.from(globeCells(block));
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), cells.length);
    const transform = new THREE.Object3D();
    const radial = new THREE.Vector3(), east = new THREE.Vector3(), south = new THREE.Vector3();
    const basis = new THREE.Matrix4(), color = new THREE.Color();
    const pitch = grid.step * block * radians;
    cells.forEach(([row, col, value], i) => {
      const phi = (90 - (grid.north - (row + block / 2) * grid.step)) * radians;
      const theta = (grid.west + (col + block / 2) * grid.step + 180) * radians;
      // Match the native globe's longitude convention.
      radial.set(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
      east.set(Math.sin(theta), 0, Math.cos(theta));
      south.crossVectors(east, radial);
      basis.makeBasis(east, radial, south);
      const height = 0.002 + 0.18 * Math.pow(Math.log1p(value) / Math.log1p(30631), 2.45);
      transform.position.copy(radial).multiplyScalar(1.002 + height / 2);
      transform.quaternion.setFromRotationMatrix(basis);
      transform.scale.set(Math.max(pitch * Math.sin(phi), pitch * 0.08) * 0.91, height, pitch * 0.91);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, color.setHex(bandOf(value).hex));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 21;
    return mesh;
  }

  function drawGlobe() {
    const THREE = window.THREE;
    if (!THREE) return;
    if (!globe) {
      globe = new THREE.Group();
      globe.name = 'rmPopulationDensity';
      globe.userData.levels = new Map();
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.001, 96, 64), new THREE.ShaderMaterial({
        vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec3 n;void main(){float v=.27+.36*max(dot(normalize(n),normalize(vec3(-.5,.7,1.))),0.);gl_FragColor=vec4(vec3(v),1.);}'
      }));
      sphere.renderOrder = 20;
      globe.add(sphere);
      scene._group.add(globe);
    }
    const block = scene._camera.position.length() < 2.15 ? 1 : 2;
    if (globe.userData.block !== block) {
      const previous = globe.userData.columns;
      if (previous) previous.visible = false;
      const levels = globe.userData.levels;
      if (!levels.has(block)) {
        const mesh = columns(block);
        levels.set(block, mesh);
        globe.add(mesh);
      }
      const mesh = levels.get(block);
      mesh.visible = true;
      globe.userData.block = block;
      globe.userData.columns = mesh;
      scene.__rmGlobeTilesDirty = true;
      scene._dirty = true;
    }
  }

  function detach() {
    if (!scene) return;
    canvas?.remove();
    if (globe) {
      globe.removeFromParent();
      globe.traverse(object => {
        if (object.isInstancedMesh) object.dispose?.();
        object.geometry?.dispose();
        object.material?.dispose();
      });
    }
    scene.__rmGlobeTilesDirty = true;
    scene._dirty = true;
    scene = canvas = globe = null;
    frame = '';
  }

  function tick() {
    raf = 0;
    if (!active()) { detach(); return; }
    if (document.hidden || error) return;
    if (grid) {
      const next = mapScene();
      if (next !== scene) { detach(); scene = next; }
      if (scene?._flatCenter) drawFlat();
      else if (scene?._camera) drawGlobe();
    }
    raf = requestAnimationFrame(tick);
  }

  function sync() {
    if (!active()) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      error = null;
      detach();
      return;
    }
    load();
    if (!document.hidden && !error && !raf) raf = requestAnimationFrame(tick);
  }

  function legend() {
    const rows = bands.map((band, i) => {
      const next = bands[i + 1];
      const name = next ? band.min + '–' + (next.min - 1) : '≥ ' + band.min;
      return { name, nameCs: name, color: '#' + band.hex.toString(16).padStart(6, '0') };
    });
    return {
      title: 'Population Density', titleCs: 'Hustota obyvatelstva', rows,
      get note() { return error ? 'Population grid unavailable.' : 'People per km² · 2020 · GPW v4. Columns use a logarithmic height scale. The zoomed-out globe shows the densest cell in each 2×2 block.'; },
      get noteCs() { return error ? 'Data hustoty se nepodařilo načíst.' : 'Obyvatelé na km² · 2020 · GPW v4. Výška sloupců je logaritmická. Oddálený glóbus ukazuje nejhustší buňku z každého bloku 2×2.'; }
    };
  }

  window.rmRegisterLayer({
    id: '80', key, selectionParam: 'population-density', name: 'Population Density', nameCs: 'Hustota obyvatelstva', priority: 51,
    adapter: { active, legend, sync, mapClick: () => true, hit: () => false, close() {}, navigate() {}, fitFeature: () => null,
      stats: () => ({ ready: !!grid, error, projection: scene?._flatCenter ? '2d' : scene ? '3d' : null, columns: globe?.userData.columns?.count || 0 }) }
  });
  window.map?.on('layeradd layerremove baselayerchange rmroute', sync);
  ['rmroute', 'popstate', 'rm-earth-globe-options', 'pageshow'].forEach(event => window.addEventListener(event, sync));
  document.addEventListener('change', () => queueMicrotask(sync));
  document.addEventListener('visibilitychange', sync);
  sync();
})();
