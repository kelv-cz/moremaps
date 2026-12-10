/* Compact lower-left icon controls for Earth, Moon and Mars lighting. */
(function () {
  'use strict';
  var compactMedia = window.matchMedia('(max-width:790px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)');
  var root = document.getElementById('map');
  if (!root) return;

  var icons = {
    night: '<path d="M19.2 15.1A7.8 7.8 0 0 1 8.9 4.8 8 8 0 1 0 19.2 15.1Z"/><path d="m17.1 4.3.5 1.3 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5.5-1.3ZM20.1 10.1l.35.9 1 .35-1 .35-.35 1-.35-1-1-.35 1-.35.35-.9Z"/>',
    clouds: '<path d="M5.2 18h13a3.1 3.1 0 0 0 .3-6.2A5.5 5.5 0 0 0 8 8.4 4.5 4.5 0 0 0 5.2 18Z"/>',
    precipitation: '<path d="M12 3.2c-2.6 3.4-5.7 6.7-5.7 10.1a5.7 5.7 0 0 0 11.4 0C17.7 9.9 14.6 6.6 12 3.2Z"/><path d="M9.3 14.1a2.8 2.8 0 0 0 2.8 2.8"/>',
    graticule: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15m6-15v15M3.5 9.5h17m-17 5h17"/>',
    rotation: '<path d="M20 7v5h-5M20 12a8 8 0 0 0-14.5-4.7L4 8M4 17v-5h5M4 12a8 8 0 0 0 14.5 4.7L20 16"/>',
    day: '<circle cx="8.5" cy="12" r="3"/><path d="M8.5 4v1.6m0 12.8V20M2 12h1.6m9.8 0H15m-11.1-5.1L5 8m7 8 1.1 1.1m0-10.2L12 8m-7 8-1.1 1.1M17 9.5l4 2.5-4 2.5z"/>',
    dayPause: '<circle cx="8.5" cy="12" r="3"/><path d="M8.5 4v1.6m0 12.8V20M2 12h1.6m9.8 0H15m-11.1-5.1L5 8m7 8 1.1 1.1m0-10.2L12 8m-7 8-1.1 1.1M17 9v6m3-6v6"/>'
  };
  var labels = { night: 'Night', clouds: 'Clouds', precipitation: document.documentElement.lang === 'cs' ? 'Srážky' : 'Precipitation', graticule: document.documentElement.lang === 'cs' ? 'Zeměpisná síť' : 'Graticule', rotation: 'Rotation' };
  var group = document.createElement('div');
  group.className = 'rm-lighting-icon-group';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Lighting and rotation');
  group.style.visibility = 'hidden';
  Object.keys(labels).forEach(function (key) {
    var item = document.createElement('div');
    item.className = 'rm-lighting-icon-item';
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'rm-lighting-icon-button rm-lighting-icon-' + key;
    button.dataset.control = key;
    button.setAttribute('aria-label', labels[key]);
    button.setAttribute('aria-pressed', 'false');
    button.title = labels[key];
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + icons[key] + '</svg>';
    button.addEventListener('click', function () {
      var input = findInput(key);
      if (!button.disabled && (input || key === 'graticule')) {
        if (key === 'graticule') window.rmEarthGraticule.toggle();
        else input.click();
      }
      sync();
    });
    item.appendChild(button);
    group.appendChild(item);
  });
  var dayButton = document.createElement('button');
  dayButton.type = 'button';
  dayButton.className = 'rm-lighting-icon-button rm-lighting-icon-day';
  dayButton.dataset.control = 'day';
  dayButton.setAttribute('aria-label', 'Play one day');
  dayButton.setAttribute('aria-pressed', 'false');
  dayButton.title = 'Play one day (24 seconds)';
  dayButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + icons.day + '</svg>';
  dayButton.addEventListener('click', function () {
    var playback = window.rmEarthNightDayPlayback;
    if (playback && !dayButton.disabled) playback.toggle();
    sync();
  });
  group.querySelector('.rm-lighting-icon-night').parentNode.appendChild(dayButton);
  var mobileExpanded = false;
  var mobileToggle = document.createElement('button');
  mobileToggle.type = 'button';
  mobileToggle.className = 'rm-lighting-mobile-toggle';
  mobileToggle.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-45 12 12)"/><circle cx="18.8" cy="5.2" r="1.5" fill="#f5f2e9"/></svg>';
  mobileToggle.setAttribute('aria-label', 'Lighting and rotation');
  mobileToggle.setAttribute('aria-expanded', 'false');
  mobileToggle.style.cssText = 'display:none;grid-column:1/-1;width:26px;height:30px;border:0;border-radius:6px;background:#f5f2e9;color:#333;font: bold 16px Arial;cursor:pointer;padding:0;justify-self:center;';
  mobileToggle.addEventListener('click', function (event) {
    event.stopPropagation();
    mobileExpanded = !mobileExpanded;
    sync();
  });
  group.appendChild(mobileToggle);
  document.addEventListener('pointerdown', function (event) {
    if (mobileExpanded && compactMedia.matches && !group.contains(event.target)) {
      mobileExpanded = false;
      sync();
    }
  }, true);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && mobileExpanded) {
      mobileExpanded = false;
      sync();
    }
  });
  root.addEventListener('rm-earth-dock-change',sync);
  root.classList.add('rm-lighting-icons-enabled');
  root.appendChild(group);
  if (window.RMCore && window.RMCore.DomEvent) window.RMCore.DomEvent.disableClickPropagation(group);

  function mapKind() {
    if (document.body.classList.contains('earth')) return 'earth';
    if (document.body.classList.contains('moon')) return 'moon';
    if (document.body.classList.contains('mars')) return 'mars';
    var path = location.pathname;
    if (/^\/(?:earth|countries|eez|flags|coats)(?:\/|$)/.test(path) || path === '/') return 'earth';
    var match = path.match(/^\/(?:cz\/)?(moon|mars)(?:\/|$)/);
    return match ? match[1] : null;
  }
  function findInput(key) {
    if (key === 'graticule') return null;
    var kind = mapKind();
    if (kind === 'earth') {
      var earthSelector = { night: '.rm-tools-earth-lighting .rm-day-night-row input[type="checkbox"],.rm-earth-lighting-controls .rm-day-night-row input[type="checkbox"],.rm-day-night-row input[type="checkbox"]', clouds: '.rm-tools-earth-lighting .rm-clouds-row input[type="checkbox"],.rm-earth-lighting-controls .rm-clouds-row input[type="checkbox"],.rm-clouds-row input[type="checkbox"]', precipitation: '.rm-tools-earth-lighting .rm-precipitation-row input[type="checkbox"],.rm-earth-lighting-controls .rm-precipitation-row input[type="checkbox"],.rm-precipitation-row input[type="checkbox"]', rotation: '.rm-tools-earth-lighting .rm-rotation-row input.rm-rotation-toggle,.rm-earth-lighting-controls .rm-rotation-row input.rm-rotation-toggle,.rm-rotation-row input.rm-rotation-toggle' }[key];
      return earthSelector && document.querySelector(earthSelector);
    }
    if (kind === 'moon' || kind === 'mars') {
      if (key === 'clouds' || key === 'precipitation') return null;
      var planetSelector = key === 'night'
        ? '.rm-tools-planet-lighting .rm-planet-night-row input[type="checkbox"],.rm-planet-options[data-planet="' + kind + '"] .rm-planet-night-row input[type="checkbox"]'
        : '.rm-tools-planet-lighting .rm-planet-rotation-toggle,.rm-planet-options[data-planet="' + kind + '"] .rm-planet-rotation-toggle';
      var selector = planetSelector;
      return document.querySelector(selector);
    }
    return null;
  }
  function isEarthFlat2D() {
    var map = window.map, flat = window.layer_earth_2d;
    return mapKind() === 'earth' && !!(map && flat && map.hasLayer(flat) && !(window.rmEarthGlobeOptions && window.rmEarthGlobeOptions.isGlobe()));
  }
  function isEarthGlobe3D() {
    var map = window.map, options = window.rmEarthGlobeOptions;
    if (mapKind() !== 'earth' || !map || !options || !options.isGlobe()) return false;
    return [window.layer_countries_globe, window.layer_eez_globe, window.layer_earth_globe].some(function (layer) {
      return !!(layer && layer._group && map.hasLayer(layer));
    });
  }
  function isAvailable(input, key) {
    if (key === 'graticule') return !!window.rmEarthGraticule?.available();
    if (key === 'day') {
      var night = findInput('night');
      return (isEarthFlat2D() || isEarthGlobe3D()) && !!(night && night.checked) && !!window.rmEarthNightDayPlayback;
    }
    if (!input) return false;
    if (key === 'rotation') {
      var kind = mapKind();
      if (kind === 'earth') {
        var earthIds = String(new URLSearchParams(location.search || '').get('v') || '').split('-');
        return earthIds.indexOf('1') !== -1 || earthIds.indexOf('8') !== -1;
      }
      if (kind === 'moon' || kind === 'mars') {
        return new URLSearchParams(location.search || '').get('g') === '1';
      }
      var row = input.closest('.rm-rotation-row,.rm-planet-rotation');
      if (row && (row.hidden || row.getAttribute('aria-hidden') === 'true')) return false;
      if (row) {
        var style = getComputedStyle(row);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
    }
    return true;
  }
  function syncDayTime(button) {
    var item = button && button.parentNode;
    if (!item) return;
    var playback = window.rmEarthNightDayPlayback;
    var date = playback && typeof playback.getDate === 'function' ? playback.getDate() : null;
    var tray = item.querySelector('.rm-lighting-day-time');
    if (!date || isNaN(date.getTime())) {
      if (tray) tray.remove();
      return;
    }
    if (!tray) {
      tray = document.createElement('div');
      tray.className = 'rm-lighting-day-time';
      tray.setAttribute('role', 'timer');
      tray.setAttribute('aria-label', 'Simulated Earth date and time in UTC');
      var time = document.createElement('time');
      time.className = 'rm-lighting-day-time-clock';
      var zone = document.createElement('span');
      zone.className = 'rm-lighting-day-time-zone';
      zone.textContent = 'UTC';
      var dateLabel = document.createElement('span');
      dateLabel.className = 'rm-lighting-day-time-date';
      tray.append(time, zone, dateLabel);
      item.appendChild(tray);
    }
    var locale = document.documentElement.lang || undefined;
    var timeText, dateText;
    try {
      timeText = new Intl.DateTimeFormat(locale, {timeZone:'UTC', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'}).format(date);
      dateText = new Intl.DateTimeFormat(locale, {timeZone:'UTC', weekday:'short', day:'numeric', month:'short', year:'numeric'}).format(date);
    } catch (error) {
      timeText = date.toISOString().slice(11, 19);
      dateText = date.toISOString().slice(0, 10);
    }
    var clock = tray.querySelector('.rm-lighting-day-time-clock');
    clock.textContent = timeText;
    clock.dateTime = date.toISOString();
    tray.querySelector('.rm-lighting-day-time-date').textContent = dateText;
  }
  function sourceRotationTray(input) {
    var row = input && input.closest('.rm-rotation-row,.rm-planet-rotation');
    return row && row.querySelector('.rm-rotation-slider-tray,.rm-planet-rotation-tray');
  }
  function syncRotationProxyValues(button, sourceTray) {
    var item = button && button.parentNode;
    var proxyTray = item && item.querySelector('.rm-lighting-icon-rotation-tray');
    if (!proxyTray || !sourceTray) return;
    var sourceInputs = sourceTray.querySelectorAll('input');
    var proxyInputs = proxyTray.querySelectorAll('input');
    Array.prototype.forEach.call(proxyInputs, function (proxyInput, index) {
      var sourceInput = sourceInputs[index];
      if (!sourceInput) return;
      if (proxyInput.value !== sourceInput.value) proxyInput.value = sourceInput.value;
      var width = sourceInput.style.getPropertyValue('width');
      if (width) proxyInput.style.setProperty('width', width, 'important');
      var valueText = sourceInput.getAttribute('aria-valuetext');
      if (valueText) proxyInput.setAttribute('aria-valuetext', valueText);
    });
  }
  function clearRotationProxy(button) {
    var item = button && button.parentNode;
    var proxyTray = item && item.querySelector('.rm-lighting-icon-rotation-tray');
    if (proxyTray) proxyTray.remove();
    button._rmSourceRotationTray = null;
    button.setAttribute('aria-expanded', 'false');
  }
  function syncRotationProxy(button, input, active) {
    var sourceTray = sourceRotationTray(input);
    if (!active || !sourceTray) {
      clearRotationProxy(button);
      return;
    }
    var item = button.parentNode;
    var existing = item.querySelector('.rm-lighting-icon-rotation-tray');
    if (existing && button._rmSourceRotationTray === sourceTray) {
      syncRotationProxyValues(button, sourceTray);
      return;
    }
    clearRotationProxy(button);
    var proxyTray = sourceTray.cloneNode(true);
    proxyTray.className = 'rm-lighting-icon-rotation-tray';
    proxyTray.removeAttribute('style');
    proxyTray.removeAttribute('aria-hidden');
    proxyTray.setAttribute('role', 'group');
    proxyTray.setAttribute('aria-label', 'Rotation speed controls');
    var sourceInputs = sourceTray.querySelectorAll('input');
    var proxyInputs = proxyTray.querySelectorAll('input');
    Array.prototype.forEach.call(proxyInputs, function (proxyInput, index) {
      var sourceInput = sourceInputs[index];
      proxyInput.removeAttribute('id');
      proxyInput.removeAttribute('name');
      proxyInput.addEventListener('input', function (event) {
        event.stopPropagation();
        if (!sourceInput) return;
        sourceInput.value = proxyInput.value;
        sourceInput.dispatchEvent(new Event('input', { bubbles: true }));
        syncRotationProxyValues(button, sourceTray);
      });
      proxyInput.addEventListener('change', function (event) {
        event.stopPropagation();
        if (!sourceInput) return;
        sourceInput.dispatchEvent(new Event('change', { bubbles: true }));
        syncRotationProxyValues(button, sourceTray);
      });
      proxyInput.addEventListener('blur', function () {
        if (!sourceInput || sourceInput.type !== 'text') return;
        sourceInput.dispatchEvent(new Event('blur'));
        syncRotationProxyValues(button, sourceTray);
      });
      proxyInput.addEventListener('click', function (event) { event.stopPropagation(); });
      proxyInput.addEventListener('keydown', function (event) { event.stopPropagation(); });
    });
    proxyTray.addEventListener('click', function (event) { event.stopPropagation(); });
    if (window.RMCore && window.RMCore.DomEvent) {
      window.RMCore.DomEvent.disableClickPropagation(proxyTray);
      window.RMCore.DomEvent.disableScrollPropagation(proxyTray);
    }
    item.appendChild(proxyTray);
    button._rmSourceRotationTray = sourceTray;
    button.setAttribute('aria-expanded', 'true');
    syncRotationProxyValues(button, sourceTray);
  }
  function hideTextControls() {
    [
      '.rm-tools-earth-lighting .rm-day-night-row',
      '.rm-tools-earth-lighting .rm-clouds-row',
      '.rm-tools-earth-lighting .rm-precipitation-row',
      '.rm-tools-earth-lighting .rm-rotation-row>label',
      '.rm-tools-earth-lighting .rm-rotation-row>input.rm-rotation-toggle',
      '.rm-tools-earth-lighting .rm-rotation-row>.rm-rotation-slider-tray',
      '.rm-tools-planet-lighting .rm-planet-night-row',
      '.rm-tools-planet-lighting .rm-planet-rotation>label',
      '.rm-tools-planet-lighting .rm-planet-rotation>input.rm-planet-rotation-toggle',
      '.rm-tools-planet-lighting .rm-planet-rotation>.rm-planet-rotation-tray'
    ].forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
        node.style.setProperty('display', 'none', 'important');
      });
    });
  }
  // Keep the desktop icon panel shaped around its actual visible cells.
  function layoutDesktopIcons(compact) {
    group.classList.toggle('rm-lighting-tetris', !compact);
    var items = Array.from(group.querySelectorAll('.rm-lighting-icon-item'));
    items.forEach(function(item){['grid-row','grid-column','left','top','right','bottom','transform','translate'].forEach(function(prop){item.style.removeProperty(prop);});});
    if (compact) {group.style.removeProperty('height');return;}
    var rows = [['night'], ['clouds','precipitation'], ['graticule','rotation']].map(function(keys){
      return keys.map(function(key){return group.querySelector('.rm-lighting-icon-'+key)?.parentNode;}).filter(function(item){return item&&!item.hidden;});
    }).filter(function(row){return row.length;});
    if(!rows.length)return;
    var widths=rows.map(function(row){return row.length===2?56:30;});
    var width=Math.max.apply(null,widths),height=rows.length*30+4;
    group.style.setProperty('display','block','important');
    group.style.setProperty('height',height+'px','important');
    group.style.setProperty('--rm-lighting-tetris-width',width+'px');
    rows.forEach(function(row,y){row.forEach(function(item,x){
      item.style.setProperty('position','absolute','important');
      item.style.setProperty('left',(2+x*26)+'px','important');
      item.style.setProperty('top',(2+y*30)+'px','important');
      item.style.setProperty('right','auto','important');
      item.style.setProperty('bottom','auto','important');
      item.style.setProperty('transform','none','important');
      item.style.setProperty('translate','none','important');
    });});
    var pts=[[.5,.5],[widths[0]-.5,.5]];
    for(var i=1;i<widths.length;i++){
      if(widths[i]!==widths[i-1]){var y=2+i*30;pts.push([widths[i-1]-.5,y],[widths[i]-.5,y]);}
    }
    pts.push([widths[widths.length-1]-.5,height-.5],[.5,height-.5]);
    function toward(p,q,d){var len=Math.hypot(q[0]-p[0],q[1]-p[1]);var r=Math.min(d,len/2)/len;return [p[0]+(q[0]-p[0])*r,p[1]+(q[1]-p[1])*r];}
    var d='';
    pts.forEach(function(p,i){var a=toward(p,pts[(i+pts.length-1)%pts.length],5),b=toward(p,pts[(i+1)%pts.length],5);d+=(i?' L':'M')+a.join(' ')+' Q'+p.join(' ')+' '+b.join(' ');});
    var svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><path d="'+d+' Z" fill="#f5f2e9" stroke="#92938a" stroke-width="1"/></svg>';
    group.style.setProperty('--rm-lighting-silhouette','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
  }
  function positionGroup() {
    if (group.hidden) return false;
    var kind = mapKind();
    if (group.parentNode !== root) root.appendChild(group);
    group.classList.remove('rm-lighting-icon-menu-row');
    var compact = compactMedia.matches;
    var mobileStyles = {display:'flex', 'flex-direction':'column', 'flex-wrap':'nowrap', 'align-items':'center', width:'30px', 'min-width':'0', 'max-width':'none', gap:'0', padding:'1px', top:'auto', bottom:'57px', left:'5px', right:'auto', 'z-index':'1000'};
    Object.keys(mobileStyles).forEach(function (key) {
      if (compact) group.style.setProperty(key, mobileStyles[key], 'important');
      else group.style.removeProperty(key);
    });
    Array.prototype.forEach.call(group.children, function (item) {
      if (item === mobileToggle) return;
      if (compact && !mobileExpanded) item.style.setProperty('display', 'none', 'important');
      else item.style.removeProperty('display');
      if (compact) {
        item.style.setProperty('width', '26px', 'important');
        item.style.setProperty('flex', '0 0 30px', 'important');
        item.style.setProperty('position', 'relative', 'important');
      } else {
        item.style.removeProperty('width');
        item.style.removeProperty('flex');
        item.style.removeProperty('position');
      }
    });
    layoutDesktopIcons(compact);
    mobileToggle.style.display = compact && !mobileExpanded ? 'block' : 'none';
    mobileToggle.setAttribute('aria-expanded', String(compact && mobileExpanded));
    if (compact) {
      var scale = root.querySelector('.mm-control-scale'), left=5, bottom=57;
      if (scale && scale.getClientRects().length) {
        var sr = scale.getBoundingClientRect();
        left=Math.round(sr.left);bottom=Math.round(innerHeight-sr.top+8);
      }
      var earthDock=kind==='earth'&&root.classList.contains('rm-mobile-earth-dock-active');
      root.style.setProperty('--rm-mobile-dock-left',left+'px');
      root.style.setProperty('--rm-mobile-dock-bottom',bottom+'px');
      group.style.setProperty('left',left+'px','important');
      group.style.setProperty('bottom',(bottom+(earthDock?76:0))+'px','important');
      return true;
    }
    mobileExpanded = false;
    var anchor = kind === 'earth'
      ? document.querySelector('.rm-earth-layer-choices .rm-countries-base-row')
      : document.querySelector(kind === 'moon' ? '.rm-country-codes-control .rm-moon-toprow' : '.rm-mars-type-control .rm-moon-toprow');
    if (!anchor || !anchor.getClientRects().length) {
      if (kind === 'earth') return false;
      var fallbackHeight = group.getBoundingClientRect().height || 120;
      group.style.top = Math.round(Math.max(8, innerHeight - fallbackHeight - 92)) + 'px';
      group.style.left = '10px';
      group.style.right = 'auto';
      return true;
    }
    var rect = anchor.getBoundingClientRect();
    var height = group.getBoundingClientRect().height || 120;
    var top = Math.max(8, rect.top - height - 7);
    if (document.body.classList.contains('rm-ui-right')) {
      group.style.left = 'auto';
      group.style.right = Math.max(8, innerWidth - rect.right) + 'px';
    } else {
      group.style.right = 'auto';
      group.style.left = Math.max(8, rect.left) + 'px';
    }
    group.style.top = Math.round(top) + 'px';
    return true;
  }
  function earthControlsReady() {
    var anchor = document.querySelector('.rm-earth-layer-choices .rm-countries-base-row');
    if (!anchor || !anchor.getClientRects().length) return false;
    var rows = [
      '.rm-countries-base-row',
      '.rm-countries-eez-row',
      '.rm-countries-capitals-row',
      '.rm-countries-flags-row',
      '.rm-countries-coats-row'
    ];
    for (var i = 0; i < rows.length; i++) {
      var row = document.querySelector('.rm-earth-layer-choices ' + rows[i]);
      if (!row || !row.querySelector('input[type="checkbox"]')) return false;
    }
    if (!findInput('night') || !findInput('clouds')) return false;
    var ids = String(new URLSearchParams(location.search || '').get('v') || '').split('-');
    if ((ids.indexOf('1') !== -1 || ids.indexOf('8') !== -1) && !findInput('rotation')) return false;
    return true;
  }
  function sync() {
    var kind = mapKind();
    hideTextControls();
    group.hidden = !kind || document.body.classList.contains('rm-ui-hidden');
    group.style.visibility = 'hidden';
    if (group.hidden || (kind === 'earth' && !compactMedia.matches && !earthControlsReady())) return;
    Array.prototype.forEach.call(group.querySelectorAll('button[data-control]'), function (button) {
      var key = button.dataset.control;
      var input = key === 'day' ? null : findInput(key);
      var available = isAvailable(input, key);
      var active = key === 'day' ? !!(window.rmEarthNightDayPlayback && window.rmEarthNightDayPlayback.isPlaying()) : !!(available && (key === 'graticule' ? window.rmEarthGraticule.active() : input && input.checked));
      button.hidden = !available;
      if (key !== 'day') button.parentNode.hidden = !available;
      button.disabled = !available;
      button.classList.toggle('is-active', !!(available && active));
      button.setAttribute('aria-pressed', available && active ? 'true' : 'false');
      if (key === 'day') {
        var dayTitle = active ? 'Stop one-day playback' : 'Play one full day (24 seconds)';
        button.title = dayTitle;
        button.setAttribute('aria-label', dayTitle);
        button.querySelector('svg').innerHTML = active ? icons.dayPause : icons.day;
        syncDayTime(button);
      }
      if (key === 'rotation') syncRotationProxy(button, input, available && input.checked);
    });
    if (positionGroup()) group.style.visibility = '';
  }
  document.addEventListener('change', function (event) {
    if (event.target && event.target.matches('.rm-day-night-row input,.rm-clouds-row input,.rm-precipitation-row input,.rm-rotation-row input,.rm-planet-night-row input,.rm-planet-rotation-toggle')) sync();
  });
  document.addEventListener('input', function (event) {
    if (!event.target || !event.target.matches('.rm-rotation-speed,.rm-rotation-value,.rm-planet-rotation-speed,.rm-planet-rotation-value')) return;
    var rotationButton = group.querySelector('.rm-lighting-icon-rotation');
    if (rotationButton && rotationButton._rmSourceRotationTray && rotationButton._rmSourceRotationTray.contains(event.target)) syncRotationProxyValues(rotationButton, rotationButton._rmSourceRotationTray);
  });
  window.addEventListener('resize', sync);
  window.addEventListener('orientationchange', function () { mobileExpanded = false; sync(); });
  window.addEventListener('rm-earth-night-day-playback', sync);
  if (window.map && typeof window.map.on === 'function') window.map.on('rmroute', sync);
  setInterval(sync, 400);
  sync();
})();
