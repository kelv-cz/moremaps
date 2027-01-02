/* Compact side icon controls for Earth, Moon and Mars lighting. */
(function () {
  'use strict';
  var compactMedia = window.matchMedia('(max-width:790px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)');
  var root = document.getElementById('map');
  if (!root) return;

  var icons = {
    mountains: '<path d="M2.5 19 9 6.5l4.2 7.3 2.3-3.6L21.5 19z"/><path d="m6.9 10.6 2.1 1.6 2-1.9"/>',
    tilt: '<path d="M3 18.5h18M3 18.5 16.5 6"/><path d="M10.5 18.5a7.6 7.6 0 0 0-2-5"/><path d="M13 5.5l3.8.2-.1 3.8"/>',
    borders: '<path d="M3 5.5 9 3l6 3 6-2.5v15L15 21l-6-3-6 2.5z"/><path d="m9 3 1 5-2 4 1 6m6-12-2 5 3 4-1 6M8 12l5-1m3 4 5-2"/>',
    temperature: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0Z"/><path d="M12 9v8m0 0v1"/>',
    bearing: '<circle cx="12" cy="12" r="9"/><path d="M12 5l3 9-3-1-3 1z" fill="currentColor"/><path d="M10 15l2 4 2-4"/>',
    night: '<path d="M19.2 15.1A7.8 7.8 0 0 1 8.9 4.8 8 8 0 1 0 19.2 15.1Z"/><path d="m17.1 4.3.5 1.3 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5.5-1.3ZM20.1 10.1l.35.9 1 .35-1 .35-.35 1-.35-1-1-.35 1-.35.35-.9Z"/>',
    satellite: '<g transform="rotate(-25 12 12)"><path d="M7.5 3.5h9a4.5 4.5 0 0 1-9 0ZM12 8v2"/><rect x="9" y="10" width="6" height="9" rx="1"/><path d="M7 14.5h2m6 0h2"/><rect x="1.5" y="10.5" width="5.5" height="8" rx=".5"/><rect x="17" y="10.5" width="5.5" height="8" rx=".5"/><path d="M1.5 14.5H7m10 0h5.5"/></g>',
    magnet: '<circle cx="12" cy="12" r="2.6"/><path d="M12 9.4C11 4 3 5.5 3 12s8 8 9 2.6M12 9.4C13 4 21 5.5 21 12s-8 8-9 2.6M12 9.4V2.5m0 12.1v6.9"/>',
    wind: '<path d="M3 8h13a2.5 2.5 0 1 0-2.5-2.5M2 12h18a2.5 2.5 0 1 1-2.5 2.5M4 16h9a2.5 2.5 0 1 1-2.5 2.5"/>',
    clouds: '<path d="M5.2 18h13a3.1 3.1 0 0 0 .3-6.2A5.5 5.5 0 0 0 8 8.4 4.5 4.5 0 0 0 5.2 18Z"/>',
    precipitation: '<path d="M12 3.2c-2.6 3.4-5.7 6.7-5.7 10.1a5.7 5.7 0 0 0 11.4 0C17.7 9.9 14.6 6.6 12 3.2Z"/><path d="M9.3 14.1a2.8 2.8 0 0 0 2.8 2.8"/>',
    graticule: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15m6-15v15M3.5 9.5h17m-17 5h17"/>',
    rotation: '<path d="M20 7v5h-5M20 12a8 8 0 0 0-14.5-4.7L4 8M4 17v-5h5M4 12a8 8 0 0 0 14.5 4.7L20 16"/>',
    day: '<circle cx="8.5" cy="12" r="3"/><path d="M8.5 4v1.6m0 12.8V20M2 12h1.6m9.8 0H15m-11.1-5.1L5 8m7 8 1.1 1.1m0-10.2L12 8m-7 8-1.1 1.1M17 9.5l4 2.5-4 2.5z"/>',
    dayPause: '<circle cx="8.5" cy="12" r="3"/><path d="M8.5 4v1.6m0 12.8V20M2 12h1.6m9.8 0H15m-11.1-5.1L5 8m7 8 1.1 1.1m0-10.2L12 8m-7 8-1.1 1.1M17 9v6m3-6v6"/>'
  };
  var labels = { borders: document.documentElement.lang==='cs'?'Hranice států':'Country borders', night: 'Night', bearing: document.documentElement.lang==='cs'?'Otáčení mapy tažením · vypnout pro sever nahoře':'Rotate map by dragging · turn off for north up', clouds: 'Clouds', precipitation: document.documentElement.lang === 'cs' ? 'Srážky' : 'Precipitation', wind: document.documentElement.lang === 'cs' ? 'Vítr' : 'Wind', temperature: document.documentElement.lang === 'cs' ? 'Teplota' : 'Temperature', graticule: document.documentElement.lang === 'cs' ? 'Zeměpisná síť' : 'Graticule', rotation: 'Rotation', satellite: document.documentElement.lang === 'cs' ? 'Družice' : 'Satellites', magnet: document.documentElement.lang === 'cs' ? 'Magnetické pole' : 'Magnetic field', mountains: document.documentElement.lang==='cs'?'3D hory · převýšení':'3D mountains · height', tilt: document.documentElement.lang==='cs'?'Naklonit pohled · také tažením pravým tlačítkem nebo dvěma prsty':'Tilt the view · or drag with the right button or two fingers' };
  // Mountains and tilt of the globe: a button with a slider beside it.
  var sliderKeys=['mountains','tilt'],sliderOpen={};
  function sliderApi(key){return key==='mountains'?window.rmEarthMountains?.height:window.rmEarthMountains?.tilt;}
  var group = document.createElement('div');
  group.className = 'rm-lighting-icon-group';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Lighting and rotation');
  group.style.visibility = 'hidden';
  var rotationOptionsOpen=false;
  var weatherKeys=['clouds','precipitation','wind','temperature'];
  // Settings beside the icons. Only one is open; it stands close to its arrow, its middle level with the icon.
  function closeOtherPanels(key){
    if(key!=='night')showPlaybackMenu(false);
    if(key!=='weather'&&window.rmEarthWeather?.isOpen())window.rmEarthWeather.close();
    if(key!=='satellite'&&satelliteApi()?.filtersOpen())satelliteApi().setFiltersOpen(false);
    if(key!=='rotation')rotationOptionsOpen=false;
    sliderKeys.forEach(function(other){if(other!==key)sliderOpen[other]=false;});
  }
  window.rmPlaceIconPanel=function(panel,arrow){
    var base=panel.offsetParent,a=arrow?.getBoundingClientRect(),icons=arrow?.parentNode.getBoundingClientRect();
    if(!base||!a?.width)return;
    panel.classList.add('rm-icon-panel');
    var b=base.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight;
    var x=a.left<icons.left?a.left-5-w:a.right+5,y=a.top+a.height/2-h/2;
    x=Math.max(6,Math.min(x,innerWidth-w-6));y=Math.max(52,Math.min(y,innerHeight-24-h));
    panel.style.setProperty('--panel-x',Math.round(x-b.left-base.clientLeft)+'px');
    panel.style.setProperty('--panel-y',Math.round(y-b.top-base.clientTop)+'px');
  };
  function placeInnerPanels(){
    group.querySelectorAll('.rm-night-playback-panel:not([hidden]),.rm-lighting-icon-rotation-tray:not([hidden])').forEach(function(panel){
      window.rmPlaceIconPanel(panel,panel.parentNode.querySelector('.rm-lighting-options-arrow'));
    });
  }
  var chevron='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>';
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
      if(key==='bearing'){toggleBearing();return;}
      if(sliderKeys.includes(key)){sliderApi(key)?.toggle();if(!sliderApi(key)?.get())sliderOpen[key]=false;sync();return;}
      if(key==='borders'){window.rmEarthBorders.toggle();sync();return;}
      var input = findInput(key);
      if (!button.disabled && (input || key === 'graticule' || key === 'wind' || key === 'satellite' || key === 'temperature' || key === 'magnet')) {
        if(key==='magnet')window.rmEarthMagnet.toggle();else if(key==='temperature')window.rmEarthTemperature.toggle();else if(key==='satellite')satelliteApi()?.toggle();
        else if (key === 'wind') window.rmEarthWind.toggle();
        else if (key === 'graticule') window.rmEarthGraticule.toggle();
        else input.click();
      }
      sync();
    });
    item.appendChild(button);
    if(sliderKeys.includes(key)){
      var tray=document.createElement('div');tray.className='rm-lighting-icon-rotation-tray rm-globe-slider';tray.hidden=true;
      var range=document.createElement('input'),shown=document.createElement('output');range.type='range';range.min='0';range.step='1';range.setAttribute('aria-label',labels[key]);
      range.addEventListener('input',function(){sliderApi(key)?.set(range.value);});
      ['pointerdown','mousedown','touchstart','click','dblclick','wheel'].forEach(function(type){tray.addEventListener(type,function(event){event.stopPropagation();},{passive:true});});
      tray.append(range,shown);item.appendChild(tray);
      window.rmMakePanelClosable(tray,key==='mountains'?(document.documentElement.lang==='cs'?'Hory':'Mountains'):(document.documentElement.lang==='cs'?'Náklon':'Tilt'),function(){sliderOpen[key]=false;sync();item.querySelector('.rm-lighting-options-arrow')?.focus({preventScroll:true});});
    }
    if(['rotation','satellite','mountains','tilt'].includes(key)){
      var options=document.createElement('button');options.type='button';options.className='rm-lighting-options-arrow';options.hidden=true;options.innerHTML=chevron;
      options.title=labels[key]+' settings';options.setAttribute('aria-label',options.title);options.setAttribute('aria-expanded','false');
      options.addEventListener('click',function(event){event.preventDefault();event.stopPropagation();closeOtherPanels(key);if(sliderKeys.includes(key))sliderOpen[key]=!sliderOpen[key];else if(key==='rotation')rotationOptionsOpen=!rotationOptionsOpen;else if(key==='satellite')satelliteApi()?.setFiltersOpen(!satelliteApi()?.filtersOpen());else window.rmEarthWeather?.toggle(key);sync();});
      item.appendChild(options);
    }
    group.appendChild(item);
  });
  // On computers the column of Earth folds into one icon above the coffee, like the menu of maps.
  var folded=false,foldButton=document.createElement('button');
  try{folded=localStorage.getItem('rm_side_icons_folded')==='1';}catch(e){}
  foldButton.type='button';foldButton.className='rm-side-fold';
  function showFold(){
    var cs=document.documentElement.lang==='cs';
    group.classList.toggle('rm-side-folded',folded);
    foldButton.innerHTML=folded?'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 7h9m6 0h3M3 17h3m6 0h9"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/></svg>':'−';
    foldButton.title=folded?(cs?'Rozbalit ovládání mapy':'Expand map controls'):(cs?'Minimalizovat ovládání mapy':'Minimize map controls');
    foldButton.setAttribute('aria-label',foldButton.title);foldButton.setAttribute('aria-expanded',String(!folded));
  }
  foldButton.addEventListener('click',function(event){
    event.preventDefault();event.stopPropagation();folded=!folded;
    try{localStorage.setItem('rm_side_icons_folded',folded?'1':'0');}catch(e){}
    if(folded)closeOtherPanels('');
    showFold();sync();
  });
  showFold();group.insertBefore(foldButton,group.firstChild);
  // A single weather-settings control shared by all four independent layers.
  var weatherBlock=document.createElement('div');
  weatherBlock.className='rm-lighting-weather-block';
  group.insertBefore(weatherBlock,group.querySelector('.rm-lighting-icon-clouds').parentNode);
  weatherKeys.forEach(function(key){weatherBlock.appendChild(group.querySelector('.rm-lighting-icon-'+key).parentNode);});
  var weatherArrow=document.createElement('button');
  weatherArrow.type='button';weatherArrow.className='rm-lighting-weather-arrow rm-lighting-options-arrow';
  weatherArrow.hidden=true;weatherArrow.innerHTML=chevron;
  weatherArrow.title=document.documentElement.lang==='cs'?'Nastavení počasí':'Weather settings';
  weatherArrow.setAttribute('aria-label',weatherArrow.title);
  weatherArrow.setAttribute('aria-expanded','false');
  weatherArrow.addEventListener('click',function(event){event.preventDefault();event.stopPropagation();closeOtherPanels('weather');window.rmEarthWeather?.toggle();sync();});
  weatherBlock.appendChild(weatherArrow);
  var dayButton = document.createElement('button');
  dayButton.type = 'button';
  dayButton.className = 'rm-lighting-icon-button rm-lighting-icon-day rm-lighting-options-arrow';
  dayButton.dataset.control = 'day';
  dayButton.setAttribute('aria-label', 'Day and year playback');
  dayButton.setAttribute('aria-haspopup','true');
  dayButton.setAttribute('aria-expanded','false');
  dayButton.setAttribute('aria-pressed', 'false');
  dayButton.title = 'Day and year playback';
  dayButton.innerHTML = chevron;
  var playbackMenu = document.createElement('div');
  playbackMenu.hidden=true;playbackMenu.className='rm-night-playback-panel';
  playbackMenu.setAttribute('role','group');
  playbackMenu.setAttribute('aria-label','Earth playback period');
  playbackMenu.style.cssText='position:absolute;z-index:1002;pointer-events:auto;';
  function showPlaybackMenu(open){playbackMenu.hidden=!open;dayButton.setAttribute('aria-expanded',String(open));dayButton.classList.toggle('is-active',!!open);if(open){syncDayTime(dayButton);placeInnerPanels();}}
  var periodSelect=document.createElement('select');periodSelect.setAttribute('aria-label','Simulation period');periodSelect.style.cssText='width:100%;height:25px;box-sizing:border-box;border:1px solid #bbb8ae;border-radius:4px;background:#f4f1e8;color:inherit;font:inherit;';
  function updatePeriodLabels(){var year=new Date().getUTCFullYear(),choices=[['day','24 hours'],['rolling','Next 12 months'],['current','Year '+year],['next','Year '+(year+1)],['interval',year+'–'+(year+1)]];if(periodSelect.options.length===0)choices.forEach(function(option){var node=document.createElement('option');node.value=option[0];node.textContent=option[1];periodSelect.appendChild(node);});else choices.forEach(function(option,i){periodSelect.options[i].textContent=option[1];});}
  updatePeriodLabels();playbackMenu.appendChild(periodSelect);
  periodSelect.addEventListener('change',function(){speedRow.hidden=periodSelect.value==='day';});
  var startButton=document.createElement('button');startButton.type='button';startButton.textContent='▶ Play';startButton.style.cssText='flex:1;height:25px;border:1px solid #bbb8ae;border-radius:4px;background:#f4f1e8;color:inherit;font:inherit;cursor:pointer;';
  startButton.addEventListener('click',function(event){event.stopPropagation();window.rmEarthNightDayPlayback?.start(periodSelect.value);sync();});
  var speedRow=document.createElement('label');speedRow.style.cssText='display:block;border-top:1px solid #ccc9bd;margin-top:3px;padding:7px 8px 3px;';
  var speedLabel=document.createElement('span');speedLabel.style.cssText='display:block;font-weight:bold;margin-bottom:5px;';speedLabel.textContent='Year duration: 2000 s';
  var speedSlider=document.createElement('input');speedSlider.type='range';speedSlider.min='60';speedSlider.max='3000';speedSlider.step='10';speedSlider.value='2000';speedSlider.setAttribute('aria-label','Year playback duration in seconds');speedSlider.style.cssText='display:block;width:100%;margin:0;accent-color:#527f50;';
  speedRow.append(speedLabel,speedSlider);speedRow.hidden=true;playbackMenu.appendChild(speedRow);
  function updateSpeedControl(){var p=window.rmEarthNightDayPlayback,seconds=p&&p.getYearDuration?p.getYearDuration():2000;speedSlider.value=String(seconds);speedLabel.textContent='Year duration: '+seconds+' s';speedSlider.setAttribute('aria-valuetext',seconds+' seconds per year');updatePeriodLabels();}
  speedSlider.addEventListener('input',function(event){event.stopPropagation();var p=window.rmEarthNightDayPlayback;if(p&&p.setYearDuration)p.setYearDuration(speedSlider.value);updateSpeedControl();});
  ['pointerdown','click','keydown','wheel'].forEach(function(type){speedSlider.addEventListener(type,function(event){event.stopPropagation();});});
  var stopButton=document.createElement('button');stopButton.type='button';stopButton.textContent='■ Live';stopButton.title='Stop and return to current time';stopButton.style.cssText=startButton.style.cssText;stopButton.addEventListener('click',function(event){event.stopPropagation();window.rmEarthNightDayPlayback?.stop();sync();});
  var playbackActions=document.createElement('div');playbackActions.style.cssText='display:flex;gap:4px;margin-top:5px;';playbackActions.append(startButton,stopButton);playbackMenu.appendChild(playbackActions);
  window.rmMakePanelClosable(playbackMenu,'Night',function(){showPlaybackMenu(false);dayButton.focus({preventScroll:true});});
  if(window.RMCore&&window.RMCore.DomEvent){window.RMCore.DomEvent.disableClickPropagation(playbackMenu);window.RMCore.DomEvent.disableScrollPropagation(playbackMenu);}
  dayButton.addEventListener('click', function (event) {
    event.stopPropagation();var playback = window.rmEarthNightDayPlayback;
    if (dayButton.disabled) return;

    if(!playback)return;
    closeOtherPanels('night');
    updateSpeedControl();speedRow.hidden=periodSelect.value==='day';showPlaybackMenu(playbackMenu.hidden);
    sync();
  });
  document.addEventListener('pointerdown',function(event){if(!playbackMenu.hidden&&!playbackMenu.contains(event.target)&&!dayButton.contains(event.target))showPlaybackMenu(false);},true);
  document.addEventListener('keydown',function(event){if(event.key==='Escape')showPlaybackMenu(false);});
  group.querySelector('.rm-lighting-icon-night').parentNode.append(dayButton,playbackMenu);
  var mobileExpanded = false;
  var mobileToggle = document.createElement('button');
  mobileToggle.type = 'button';
  mobileToggle.className = 'rm-lighting-mobile-toggle';
  mobileToggle.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-45 12 12)"/><circle cx="18.8" cy="5.2" r="1.5" fill="#f5f2e9"/></svg>';
  mobileToggle.setAttribute('aria-label', 'Lighting and rotation');
  mobileToggle.setAttribute('aria-expanded', 'false');
  mobileToggle.style.cssText = 'display:none;';
  mobileToggle.addEventListener('click', function (event) {
    event.stopPropagation();
    mobileExpanded = !mobileExpanded;
    sync();
  });
  group.appendChild(mobileToggle);
  document.addEventListener('pointerdown', function (event) {
    if (mobileExpanded && compactMedia.matches && !group.contains(event.target) && !event.target.closest('.rm-weather-timeline,.rm-satellite-filters')) {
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

  function satelliteApi() {
    return mapKind()==='moon' ? window.rmMoonSatellites : mapKind()==='mars' ? window.rmMarsSatellites : window.rmEarthSatellites;
  }
  function mapKind() {
    var key=window.RMRouteIdentity?.resolve(location.href)?.key;
    return key==='earth'||key==='moon'||key==='mars'?key:null;
  }
  function findInput(key) {
    if (key === 'wind'||key==='satellite'||key==='temperature'||key==='magnet') return null;
    if (key === 'graticule' || key === 'borders' || sliderKeys.includes(key)) return null;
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
    if(key==='bearing'||key==='borders')return mapKind()==='earth';
    if(sliderKeys.includes(key))return mapKind()==='earth'&&!!sliderApi(key)?.available();
    if(key==='satellite')return (['earth','moon','mars'].includes(mapKind()))&&!!satelliteApi()?.available();
    if(key==='magnet')return mapKind()==='earth'&&!!window.rmEarthMagnet?.available();
    if(key==='temperature')return mapKind()==='earth'&&!!window.rmEarthTemperature?.available();
    if(key==='wind')return mapKind()==='earth'&&!!window.rmEarthWind?.available();
    if (key === 'graticule') return !!window.rmEarthGraticule?.available();
    if (key === 'day') {
      var night = findInput('night');
      return (isEarthFlat2D() || isEarthGlobe3D()) && !!(night && night.checked && window.rmEarthNightDayPlayback);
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
    if(playbackMenu.hidden)return;
    var date = playback && typeof playback.getDate === 'function' ? playback.getDate() : null;
    if(!date||isNaN(date.getTime()))date=new Date();
    var tray = playbackMenu.querySelector('.rm-lighting-day-time');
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
      playbackMenu.insertBefore(tray,periodSelect);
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
    var season=playback.getSeason&&playback.getSeason(),guide=playback.getGuides&&playback.getGuides();
    tray.querySelector('.rm-lighting-day-time-date').textContent = dateText;
    var seasonNode=tray.querySelector('.rm-lighting-season');
    if(guide){
      if(!seasonNode){
        seasonNode=document.createElement('div');seasonNode.className='rm-lighting-season';
        seasonNode.style.cssText='grid-column:1/-1;grid-row:3;display:grid;grid-template-columns:16px 1fr;grid-template-rows:108px auto;column-gap:8px;row-gap:5px;font-size:12px;line-height:14px;min-width:0;padding:5px 0 2px;';
        seasonNode.innerHTML='<div style="position:relative;width:7px;justify-self:center;margin:6px 0;border-radius:4px;background:linear-gradient(to bottom,#d1a13d,#e8e5d7 50%,#7898b4);border:1px solid #6b7064"><i style="position:absolute;top:50%;left:-3px;width:13px;border-top:1px solid #657067"></i><i data-dot style="position:absolute;left:50%;width:10px;height:10px;transform:translate(-50%,-50%);background:#ffd05a;border:1px solid #42381f;border-radius:50%;z-index:1"></i></div><div style="position:relative;display:flex;flex-direction:column;justify-content:space-between;font-variant-numeric:tabular-nums"><span>23.44° N</span><span>0°</span><span>23.44° S</span><strong data-decl style="position:absolute;left:0;white-space:nowrap;background:#f6f5ef;padding:1px 3px;border-radius:3px;transform:translateY(-50%);color:#795600"></strong></div><div data-event style="grid-column:1/-1;font-weight:bold;white-space:normal"></div>';
        tray.appendChild(seasonNode);
      }
      var dec=guide.declination,abs=Math.abs(dec);
      seasonNode.querySelector('[data-decl]').textContent='Sun: '+abs.toFixed(2)+'° '+(abs<.005?'':dec>0?'N':'S');
      var pos=Math.max(0,Math.min(1,(1-dec/guide.tilt)/2));
      seasonNode.querySelector('[data-dot]').style.top=(pos*100)+'%';
      var value=seasonNode.querySelector('[data-decl]');
      value.style.top=(Math.max(.17,Math.min(.83,pos))*100)+'%';
      value.style.visibility='visible';
      value.style.left='auto';value.style.right='0';
      seasonNode.querySelector('[data-event]').textContent=season||'';
      tray.style.setProperty('height','auto','important');
      tray.style.setProperty('min-height','155px','important');
      tray.style.setProperty('grid-template-rows','19px 16px auto','important');
    }else{
      if(seasonNode)seasonNode.remove();
      tray.style.removeProperty('height');tray.style.removeProperty('min-height');tray.style.removeProperty('grid-template-rows');
    }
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
    item.appendChild(proxyTray);window.rmMakePanelClosable(proxyTray,'Rotation',function(){rotationOptionsOpen=false;sync();item.querySelector('.rm-lighting-options-arrow')?.focus({preventScroll:true});});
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
  // Lay out controls in real rows, with their own backgrounds. No absolute
  // icon coordinates or separate SVG silhouette that can drift from the icons.
  var desktopRows=[],compactPair=null,compactRotation=null;
  function layoutDesktopIcons(compact) {
    var items=Array.from(group.querySelectorAll('.rm-lighting-icon-item')).filter(function(item){return !weatherBlock.contains(item);});
    if(compact){
      if(desktopRows.length){items.forEach(function(item){group.insertBefore(item,mobileToggle);});group.insertBefore(weatherBlock,group.querySelector('.rm-lighting-icon-graticule').parentNode);desktopRows.forEach(function(row){if(row!==weatherBlock)row.remove();});desktopRows=[];}
      weatherBlock.classList.remove('rm-lighting-real-row');
      if(!compactPair){compactPair=document.createElement('div');compactPair.className='rm-lighting-grid-satellite-pair';compactPair.style.cssText='display:flex;flex:none;gap:0;align-items:center;width:max-content;height:30px';group.insertBefore(compactPair,group.querySelector('.rm-lighting-icon-graticule').parentNode);['graticule','satellite','magnet'].forEach(function(key){compactPair.appendChild(group.querySelector('.rm-lighting-icon-'+key).parentNode);});}
      if(!compactRotation){compactRotation=document.createElement('div');compactRotation.style.cssText='flex:none;width:max-content;height:30px';group.insertBefore(compactRotation,rotationItem);compactRotation.append(compass.parentNode,rotationItem);group.insertBefore(group.querySelector('.rm-lighting-icon-borders').parentNode,compactRotation);}
      compactRotation.style.display=mobileExpanded&&(!rotationItem.hidden||!compass.parentNode.hidden)?'flex':'none';
      compactPair.style.display=mobileExpanded&&Array.from(compactPair.children).some(function(item){return !item.hidden;})?'flex':'none';
      group.classList.remove('rm-lighting-tetris','rm-lighting-real-rows');
      group.style.removeProperty('height');
      return;
    }
    group.classList.remove('rm-lighting-tetris');
    group.classList.add('rm-lighting-real-rows');
    group.style.removeProperty('height');
    if(!desktopRows.length){
      [['night'],['weather'],['graticule'],['satellite'],['magnet'],['borders'],['bearing'],['rotation'],['mountains'],['tilt']].forEach(function(keys){
        if(keys[0]==='weather'){weatherBlock.classList.add('rm-lighting-real-row');group.insertBefore(weatherBlock,mobileToggle);desktopRows.push(weatherBlock);return;}
        var row=document.createElement('div');row.className='rm-lighting-real-row'+(keys[0]==='night'?' rm-lighting-night-row':'');group.insertBefore(row,mobileToggle);
        keys.forEach(function(key){var item=group.querySelector('.rm-lighting-icon-'+key).parentNode;row.appendChild(item);});
        desktopRows.push(row);
      });
      if(compactRotation){compactRotation.remove();compactRotation=null;}
      if(compactPair){compactPair.remove();compactPair=null;}
    }
    var visibleRows=desktopRows.filter(function(row){
      var count=row===weatherBlock?(weatherKeys.some(function(key){return !group.querySelector('.rm-lighting-icon-'+key).parentNode.hidden;})?1:0):Array.from(row.children).filter(function(item){return !item.hidden;}).length;
      row.hidden=!count;
      row.dataset.cells=String(count);
      return count>0;
    });
    visibleRows.forEach(function(row,i){
      var count=Number(row.dataset.cells),prev=visibleRows[i-1],next=visibleRows[i+1];
      row.classList.toggle('rm-lighting-first',!prev);
      row.classList.toggle('rm-lighting-last',!next);
      row.classList.toggle('rm-lighting-upper-step',!prev||Number(prev.dataset.cells)<count);
      row.classList.toggle('rm-lighting-lower-step',!next||Number(next.dataset.cells)<count);
    });
  }
  // Reveal the restored Earth choice once. Routine UI sync must respect manual scrolling.
  var revealedRow = null, revealedHeight = 0;
  function revealLayerChoice(list, bounds) {
    var row = list.querySelector('label.mm-control-layers-overlays:has(input[data-id]:checked)');
    if (!row) { revealedRow = null; return; }
    if (row === revealedRow && bounds.height === revealedHeight) return;
    var box = row.getBoundingClientRect();
    if (!box.height) return;
    revealedRow = row;
    revealedHeight = bounds.height;
    if (box.bottom > bounds.bottom) list.scrollTop += Math.ceil(box.bottom - bounds.bottom);
    else if (box.top < bounds.top) list.scrollTop -= Math.ceil(bounds.top - box.top);
  }
  var observedLayerList = null;
  var layerListObserver = new ResizeObserver(sync);
  var observedLegend = null, legendObserver = new ResizeObserver(function(){requestAnimationFrame(sync);});
  // Phones: on the legend button, or in its place when the map has no legend.
  function placePhoneIcons() {
    var legend=root.querySelector(':scope>.rm-earth-map-info'),box=legend&&legend.getBoundingClientRect();
    if(legend&&legend!==observedLegend){if(observedLegend)legendObserver.unobserve(observedLegend);observedLegend=legend;legendObserver.observe(legend);}
    var bottom=box&&box.height?innerHeight-box.top+6:59;
    bottom=Math.max(59,Math.min(bottom,innerHeight-56-group.getBoundingClientRect().height));
    group.style.setProperty('left','auto','important');
    group.style.setProperty('right','8px','important');
    group.style.setProperty('top','auto','important');
    group.style.setProperty('bottom',Math.round(bottom)+'px','important');
    return true;
  }
  // Elsewhere they stand on the coffee square.
  function placeEarthIcons() {
    var right = !document.body.classList.contains('rm-ui-right');
    group.style.setProperty('left',right?'auto':'10px','important');
    group.style.setProperty('right',right?'10px':'auto','important');
    group.style.setProperty('bottom','auto','important');
    var floor=innerHeight-54,rows=Array.from(group.querySelectorAll('.rm-lighting-icon-item')).filter(function(item){return !item.hidden;}).length;
    var cell=Math.max(22,Math.min(34,Math.floor((floor-72)/Math.max(1,rows))-2))+'px';
    if(group.style.getPropertyValue('--cell')!==cell)group.style.setProperty('--cell',cell);
    var height=group.getBoundingClientRect().height;
    group.style.setProperty('top',Math.max(56,Math.round(right?floor-height:(innerHeight-height)/2))+'px','important');
    return true;
  }
  function positionGroup() {
    if (group.hidden) return false;
    var kind = mapKind();
    var compact = compactMedia.matches;
    var layerList = kind === 'earth' && !compact ? root.querySelector('.rm-earth-layer-choices') : null;
    if (layerList !== observedLayerList) {
      layerListObserver.disconnect();
      revealedRow = null;
      observedLayerList = layerList;
      if (layerList) layerListObserver.observe(layerList);
    }
    if (group.parentNode !== root) root.appendChild(group);
    group.classList.remove('rm-lighting-icon-menu-row');
    // Every icon has a row of its own. Only a phone held sideways is too low for that.
    var single=!compact||innerHeight>=560;
    group.classList.toggle('rm-lighting-single',single);
    var mobileStyles = {display:'flex', 'flex-direction':'column', 'flex-wrap':'nowrap', 'align-items':mobileExpanded?'flex-start':'center', width:mobileExpanded&&!single&&((kind==='earth'&&!weatherBlock.hidden)||((kind==='moon'||kind==='mars')&&satelliteApi()?.available()))?'56px':'30px', 'min-width':'0', 'max-width':'none', gap:'0', padding:mobileExpanded?'1px':'0', top:'auto', bottom:'57px', left:'5px', right:'auto', 'z-index':'1000'};
    Object.keys(mobileStyles).forEach(function (key) {
      if (compact) group.style.setProperty(key, mobileStyles[key], 'important');
      // Earth sets its own edges below. Clearing them first made this timer lay
      // out the whole page twice each time, although nothing had moved.
      else if (!(kind === 'earth' && /^(left|right|top|bottom)$/.test(key)) && group.style.getPropertyPriority(key)) group.style.removeProperty(key);
    });
    group.classList.toggle('rm-earth-side-icons',kind==='earth');
    layoutDesktopIcons(compact);
    weatherBlock.classList.toggle('rm-lighting-weather-collapsed',compact&&!mobileExpanded);
    Array.prototype.forEach.call(group.querySelectorAll('.rm-lighting-icon-item'), function (item) {
      if (compact && !mobileExpanded) item.style.setProperty('display', 'none', 'important');
      else item.style.removeProperty('display');
      if (compact) {
        item.style.setProperty('width', '26px', 'important');
        item.style.setProperty('flex', (compactPair?.contains(item)||compactRotation?.contains(item))?'0 0 26px':'0 0 30px', 'important');
        item.style.setProperty('position', 'relative', 'important');
      } else {
        item.style.removeProperty('width');
        item.style.removeProperty('flex');
        item.style.removeProperty('position');
      }
      ['grid-row','grid-column','left','top','right','bottom','transform','translate'].forEach(function(prop){item.style.removeProperty(prop);});
    });
    group.classList.toggle('rm-lighting-collapsed',compact&&!mobileExpanded);
    mobileToggle.style.display = compact && !mobileExpanded ? 'block' : 'none';
    mobileToggle.setAttribute('aria-expanded', String(compact && mobileExpanded));
    if (compact) {
      var scale = root.querySelector('.mm-control-scale'), left=5, bottom=57;
      var earthDock=kind==='earth'&&root.classList.contains('rm-mobile-earth-dock-active');
      if (kind==='earth' && !earthDock) return false;
      if (scale && scale.getClientRects().length) {
        var sr = scale.getBoundingClientRect();
        left=Math.round(sr.left);bottom=Math.round(innerHeight-sr.top+8);
      }
      root.style.setProperty('--rm-mobile-dock-left',left+'px');
      root.style.setProperty('--rm-mobile-dock-bottom',bottom+'px');
      if (earthDock) return placePhoneIcons();
      group.style.setProperty('left',left+'px','important');
      group.style.setProperty('bottom',bottom+'px','important');
      return true;
    }
    mobileExpanded = false;
    var anchor = kind === 'earth'
      ? layerList
      : document.querySelector(kind === 'moon' ? '.rm-country-codes-control .rm-moon-toprow' : '.rm-mars-type-control .rm-moon-toprow');
    if (kind === 'earth' && (!layerList?.querySelector('.rm-countries-base-row') ||
        root.querySelector('.rm-countries-overlay-control .rm-registered-theme-row'))) return false;
    if (!anchor || !anchor.getClientRects().length) {
      if (kind === 'earth') return false;
      var fallbackHeight = group.getBoundingClientRect().height || 120;
      group.style.top = Math.round(Math.max(8, innerHeight - fallbackHeight - 92)) + 'px';
      group.style.left = '10px';
      group.style.right = 'auto';
      return true;
    }
    var rect = anchor.getBoundingClientRect();
    if (layerList) {
      revealLayerChoice(layerList, rect);
      return placeEarthIcons();
    }
    var height = group.getBoundingClientRect().height || 120;
    var top = Math.max(8, rect.top - height - (kind==='earth'?12:7));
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
  function sync() {
    if(document.hidden)return;
    var kind = mapKind();
    if(bearing!=null&&kind!=='earth'){bearing=null;applyBearing();}
    if(bearing!=null&&controlled!==earthScene())applyBearing();
    hideTextControls();
    group.hidden = !kind || document.body.classList.contains('rm-ui-hidden');
    if (group.hidden) {group.style.visibility='hidden';showPlaybackMenu(false);return;}
    Array.prototype.forEach.call(group.querySelectorAll('button[data-control]'), function (button) {
      var key = button.dataset.control;
      var input = key === 'day' ? null : findInput(key);
      var available = isAvailable(input, key);
      var active = sliderKeys.includes(key)?!!(available&&sliderApi(key).get()):key==='bearing'?bearing!=null:key==='borders'?window.rmEarthBorders.on():key === 'day' ? !!window.rmEarthNightDayPlayback?.isPlaying() : !!(available && (key==='magnet'?window.rmEarthMagnet.active():key==='temperature'?window.rmEarthTemperature.active():key==='satellite'?satelliteApi()?.active():key === 'wind' ? window.rmEarthWind.active() : key === 'graticule' ? window.rmEarthGraticule.active() : input && input.checked));
      button.hidden = !available;
      if (key !== 'day') button.parentNode.hidden = !available;
      button.disabled = !available;
      button.classList.toggle('is-active', key==='day'?!!(available&&!playbackMenu.hidden):!!(available&&active));
      if(key==='satellite'&&available){button.title=satelliteApi()?.status();button.setAttribute('aria-label',labels.satellite);}
      if(key==='wind'&&available){button.title=window.rmEarthWind.status();button.setAttribute('aria-label',button.title);}
      if(weatherKeys.includes(key)){
        var readiness=key==='clouds'?window.rmEarthCloudStatus?.():key==='precipitation'?window.rmEarthRainStatus?.():key==='wind'?window.rmEarthWind?.readiness?.():window.rmEarthTemperature?.readiness?.();
        var loading=window.rmEarthWeather?.isOpen()?window.rmEarthWeather?.isLoading?.():readiness?.loading;
        var state=active?(readiness?.ready&&readiness?.rendered?'ready':loading?'loading':readiness?.ready?'loading':'unavailable'):'off';
        button.dataset.weatherState=state;
        var title=labels[key]+(state==='off'?'':state==='ready'?' · data displayed':state==='loading'?' · loading data':' · data unavailable / retrying');
        button.title=title;button.setAttribute('aria-label',title);
      }
      button.setAttribute('aria-pressed', available && active ? 'true' : 'false');
      if (key === 'day') {
        var dayTitle='Night · date, time and playback';
        button.setAttribute('aria-expanded',String(!playbackMenu.hidden));
        if(!available)showPlaybackMenu(false);else {var sharedWeather=!!window.rmEarthWeather?.isOpen();startButton.disabled=sharedWeather;startButton.title=sharedWeather?'Time controlled by Weather':'Play Night simulation';startButton.style.opacity=sharedWeather?'.5':'1';periodSelect.disabled=sharedWeather;speedSlider.disabled=sharedWeather;stopButton.disabled=sharedWeather||(!active&&!window.rmEarthNightDayPlayback?.getDate());stopButton.style.opacity=stopButton.disabled?'.5':'1';}
        button.title = dayTitle;
        button.setAttribute('aria-label', dayTitle);
        // The small chevron opens playback options.
        syncDayTime(button);
      }
      if(sliderKeys.includes(key)){
        if(!available)sliderOpen[key]=false; // zero on the slider does not put it away
        var api=sliderApi(key),tray=button.parentNode.querySelector('.rm-globe-slider'),shown=!!sliderOpen[key];
        var arrow=button.parentNode.querySelector('.rm-lighting-options-arrow');arrow.hidden=!active&&!shown;arrow.setAttribute('aria-expanded',String(shown));tray.hidden=!shown;
        if(!tray.hidden){var range=tray.querySelector('input'),value=api.get();range.max=String(api.max);if(Number(range.value)!==value)range.value=String(value);tray.querySelector('output').textContent=value+api.unit;range.setAttribute('aria-valuetext',value+api.unit);}
      }
      if(key==='rotation'){
        if(!available||!active)rotationOptionsOpen=false;
        var arrow=button.parentNode.querySelector('.rm-lighting-options-arrow');
        var hasOptions=!!(available&&active&&sourceRotationTray(input));
        arrow.hidden=!hasOptions;arrow.setAttribute('aria-expanded',String(hasOptions&&rotationOptionsOpen));
        syncRotationProxy(button,input,hasOptions&&rotationOptionsOpen);
      }
      if(key==='satellite'){
        var arrow=button.parentNode.querySelector('.rm-lighting-options-arrow');
        arrow.hidden=!(available&&active);arrow.setAttribute('aria-expanded',String(!!(available&&active&&satelliteApi()?.filtersOpen())));
      }
    });
    weatherBlock.hidden=!weatherKeys.some(function(key){return !group.querySelector('.rm-lighting-icon-'+key).parentNode.hidden;});
    var weatherAvailable=!!window.rmEarthWeather?.available()&&weatherKeys.some(function(key){var b=group.querySelector('.rm-lighting-icon-'+key);return !b.hidden&&b.classList.contains('is-active');});
    weatherArrow.hidden=!weatherAvailable;
    weatherArrow.setAttribute('aria-expanded',String(weatherAvailable&&!!window.rmEarthWeather?.isOpen()));
    var anyAvailable=Array.from(group.querySelectorAll('button[data-control]')).some(function(button){return !button.hidden&&!button.disabled;});
    group.style.visibility=anyAvailable&&positionGroup()?'':'hidden';
    satelliteApi()?.updateFilters();
    placeInnerPanels();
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
  window.addEventListener('rm-earth-wind',sync);window.addEventListener('rm-earth-temperature',sync);
  window.addEventListener('rm-earth-satellites',sync);
  window.addEventListener('rm-earth-weather-time',sync);
  if (window.map && typeof window.map.on === 'function') window.map.on('rmroute', sync);
  // Bearing is the clockwise screen angle of north. A present zero keeps the tool armed.
  const compass=group.querySelector('.rm-lighting-icon-bearing');
  const rotationItem=group.querySelector('.rm-lighting-icon-rotation').parentNode;
  let bearing=null,controlled=null,saveTimer=0,skipClick=false;
  const fingers=new Map();
  function earthScene(){
    if(mapKind()!=='earth')return null;
    return [window.layer_earth_2d,window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe]
      .find(s=>s?._container&&window.map?.hasLayer(s))||null;
  }
  function orient(s,value){
    if(!s)return;
    if(s._flatCenter){
      s._earthProjection?.setBearing?.(value);
      for(const m of [s._openFreeMapMap,s._openInfraMapMap])if(m?.setBearing&&Math.abs((m.getBearing()+value)%360)>.001)m.setBearing(-value);
    }else if(s._camera){
      s._camera.rotation.z=-value*Math.PI/180;
      s._camera.updateMatrixWorld(true);
      s.__rmLabelFrameState=null;s.__rmGlobeTilesDirty=true;s._dirty=true;
    }
  }
  function applyBearing(){
    const next=bearing==null?null:earthScene();
    if(controlled!==next){
      fingers.clear();
      if(controlled){
        orient(controlled,0);
        controlled._container?.classList.remove('rm-manual-bearing');
      }
      controlled=next;
      controlled?._container.classList.add('rm-manual-bearing');
    }
    orient(controlled,bearing||0);
    compass.firstElementChild.style.transform='rotate('+(bearing||0)+'deg)';
  }
  function saveBearing(){
    clearTimeout(saveTimer);
    const url=new URL(location.href);
    if(mapKind()!=='earth')return;
    if(bearing==null)url.searchParams.delete('bearing');
    else url.searchParams.set('bearing',String(Math.round(bearing*10)%3600/10));
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  }
  function readBearing(){
    clearTimeout(saveTimer);
    const param=new URL(location.href).searchParams.get('bearing');
    bearing=mapKind()==='earth'&&param!==null&&param!==''&&Number.isFinite(+param)?((+param%360)+360)%360:null;
    applyBearing();
  }
  function toggleBearing(){
    bearing=bearing==null?0:null;
    applyBearing();saveBearing();sync();
  }
  function onMap(e){
    return controlled?._container?.contains(e.target)&&!e.target.closest('button,a,input,select,textarea,[role="dialog"],.rm-popup-docked,.mm-control,.rm-pop');
  }
  function direction(){
    const [a,b]=fingers.values(),r=controlled._container.getBoundingClientRect();
    const x=a.x-(b?b.x:r.left+r.width/2),y=a.y-(b?b.y:r.top+r.height/2);
    return Math.hypot(x,y)<12?null:Math.atan2(y,x);
  }
  window.addEventListener('pointerdown',function(e){
    if(!onMap(e)||e.button!==0||fingers.size>=2)return;
    e.stopImmediatePropagation();
    if(!fingers.size)skipClick=false;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
    if(fingers.size>1)skipClick=true;
    else {
      const r=controlled._container.getBoundingClientRect();
      fingers.get(e.pointerId).central=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<40;
    }
    controlled._container.setPointerCapture(e.pointerId);
  },true);
  window.addEventListener('pointermove',function(e){
    const a=fingers.get(e.pointerId);if(!a)return;
    e.stopImmediatePropagation();
    if(!skipClick&&Math.hypot(e.clientX-a.startX,e.clientY-a.startY)<3)return;
    skipClick=true;
    const prev=direction(),dx=e.clientX-a.x,dy=e.clientY-a.y;
    a.x=e.clientX;a.y=e.clientY;
    const next=direction();
    const delta=(a.central&&fingers.size===1)||prev==null||next==null?(dx-dy)*.4:(next-prev)*180/Math.PI;
    bearing=(bearing+delta+720)%360;
    applyBearing();clearTimeout(saveTimer);saveTimer=setTimeout(saveBearing,120);
  },true);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,function(e){
    if(!fingers.delete(e.pointerId))return;
    e.stopImmediatePropagation();saveBearing();
  },true);
  // Keep the original pan handlers out of this gesture, including legacy touch events.
  for(const name of ['mousedown','mousemove','mouseup','touchstart','touchmove','touchend','touchcancel'])window.addEventListener(name,function(e){
    if(onMap(e))e.stopImmediatePropagation();
  },{capture:true,passive:true});
  window.addEventListener('click',function(e){
    if(skipClick&&onMap(e)){e.stopImmediatePropagation();e.preventDefault();skipClick=false;}
  },true);
  window.addEventListener('popstate',function(){readBearing();sync();});
  window.addEventListener('blur',function(){if(fingers.size){fingers.clear();saveBearing();}});
  const bearingStyle=document.createElement('style');
  bearingStyle.textContent='.rm-manual-bearing,.rm-manual-bearing canvas{touch-action:none!important;cursor:grab!important}.rm-manual-bearing:active canvas{cursor:grabbing!important}';
  // Match the existing control cascade. RTL reverses flex rows and grid
  // columns without reflecting the artwork, labels, or slider inputs.
  bearingStyle.textContent+=`
    #map#map#map#map#map#map#map .rm-lighting-icon-group.rm-earth-side-icons {
      --out-left:auto; --out-right:calc(100% + 3px);
      direction:rtl;
      & .rm-lighting-icon-item {direction:ltr}
      & .rm-lighting-options-arrow {left:var(--out-left)!important;right:var(--out-right)!important}
    }
    body:not(.rm-ui-right) #map#map#map#map#map#map#map .rm-earth-side-icons {
      & .rm-lighting-options-arrow svg {scale:-1 1}
      &>.rm-lighting-real-row {
        border-radius:0!important;
        &.rm-lighting-first {border-top-right-radius:6px!important}
        &.rm-lighting-last {border-bottom-right-radius:6px!important}
        &.rm-lighting-upper-step {border-top-left-radius:6px!important}
        &.rm-lighting-lower-step {border-bottom-left-radius:6px!important}
      }
    }
    body.rm-ui-right #map#map#map#map#map#map#map .rm-lighting-icon-group.rm-earth-side-icons {
      direction:ltr;
      --out-left:calc(100% + 3px); --out-right:auto;
    }`;
  bearingStyle.textContent+=`
    #map .rm-globe-slider[hidden]{display:none!important}
    #map .rm-globe-slider.rm-globe-slider input{width:65px!important;min-width:0;margin:0;accent-color:#527f50;touch-action:none}
    .rm-globe-slider output{min-width:28px;text-align:right;font:12px Arial,sans-serif;font-variant-numeric:tabular-nums}`;
  // On computers the icons are as large as the buttons at the top of the map.
  bearingStyle.textContent+=`
    #map#map#map#map#map#map#map#map .rm-lighting-icon-group.rm-lighting-real-rows {
      &>.rm-lighting-real-row:not(.rm-lighting-weather-block) {height:calc(var(--cell,34px) + 2px);padding:1px}
      &>.rm-lighting-weather-block {width:36px;height:auto;padding:1px;grid-template-columns:34px;grid-template-rows:none;grid-auto-rows:var(--cell,34px);row-gap:2px}
      & .rm-lighting-icon-item:not([hidden]) {flex:0 0 34px;width:34px;height:var(--cell,34px)}
      & .rm-lighting-icon-button:not(.rm-lighting-options-arrow) {flex-basis:34px;width:34px;height:var(--cell,34px);min-width:34px;min-height:0;
        &>svg {width:20px;height:20px}
      }
      & .rm-lighting-icon-item>.rm-lighting-options-arrow {top:calc(var(--cell,34px)/2 - 9px);border-radius:4px!important}
    }
    #map#map#map#map#map#map#map#map .rm-lighting-icon-group.rm-lighting-single {
      & .rm-lighting-weather-block>.rm-lighting-icon-item {grid-area:auto!important}
      &:not(.rm-lighting-real-rows) {
        &>.rm-lighting-weather-block {width:28px;height:auto;grid-template-columns:26px;grid-template-rows:none;grid-auto-rows:30px;padding:0}
        &>div:has(>.rm-lighting-icon-item):not(.rm-lighting-weather-block) {flex-direction:column;height:auto!important}
      }
      & .rm-lighting-icon-item>.rm-lighting-options-arrow {right:calc(100% + 3px)!important}
    }
    body.rm-ui-right #map#map#map#map#map#map#map#map .rm-lighting-icon-group.rm-lighting-single .rm-lighting-icon-item>.rm-lighting-options-arrow {right:auto!important}`;
  bearingStyle.textContent+=`
    #map .rm-side-fold{display:none}
    @media (min-width:791px) and (min-height:521px),(min-width:1101px){
      #map#map#map#map#map#map#map#map .rm-lighting-icon-group.rm-earth-side-icons {
        &>.rm-side-fold {order:-1;pointer-events:auto!important;display:flex;align-items:center;justify-content:center;flex:none;width:36px;height:18px;margin:0;padding:0;border:0;border-radius:6px 6px 0 0;background:#f5f2e9;color:#555;font:16px/1 Arial,sans-serif;cursor:pointer;
          &:hover {color:#000;background:#fff}
          & svg {width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
        }
        &:not(.rm-side-folded)>.rm-side-fold~* {border-top-left-radius:0!important;border-top-right-radius:0!important}
        &.rm-side-folded {
          &>:not(.rm-side-fold) {display:none!important}
          &>.rm-side-fold {height:36px;border-radius:6px;color:#24322d}
        }
      }
    }`;
  document.head.appendChild(bearingStyle);
  window.rmEarthMountains?.onChange(sync);
  readBearing();
  var uiTimer=0,clockTimer=0;function syncTimers(){if(document.hidden){clearInterval(uiTimer);clearInterval(clockTimer);uiTimer=clockTimer=0;return;}if(!uiTimer)uiTimer=setInterval(sync,400);if(!clockTimer)clockTimer=setInterval(function(){var p=window.rmEarthNightDayPlayback;if(!group.hidden&&!playbackMenu.hidden&&p)syncDayTime(dayButton);},100);sync();}document.addEventListener('visibilitychange',syncTimers);syncTimers();
})();
