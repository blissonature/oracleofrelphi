// Live traditional sect, halb, and hayz summary for Planetary Hours.
// Planet glyphs are rendered only through the canonical Relphi glyph component.
(function () {
  'use strict';
  const PLANETS = Object.freeze([
    Object.freeze({ id:'sun', body:'Sun', sect:'diurnal', gender:'masculine' }),
    Object.freeze({ id:'moon', body:'Moon', sect:'nocturnal', gender:'feminine' }),
    Object.freeze({ id:'mercury', body:'Mercury', sect:'variable', gender:'variable' }),
    Object.freeze({ id:'venus', body:'Venus', sect:'nocturnal', gender:'feminine' }),
    Object.freeze({ id:'mars', body:'Mars', sect:'nocturnal', gender:'masculine' }),
    Object.freeze({ id:'jupiter', body:'Jupiter', sect:'diurnal', gender:'masculine' }),
    Object.freeze({ id:'saturn', body:'Saturn', sect:'diurnal', gender:'masculine' })
  ]);
  const PLANET_BY_ID = new Map(PLANETS.map(planet => [planet.id, planet]));
  const PLANET_UNICODE = Object.freeze({
    sun:'☉', moon:'☽', mercury:'☿', venus:'♀', mars:'♂', jupiter:'♃', saturn:'♄'
  });
  const WATCH_IDS = new Set([
    'useSystem','datePick','timePick','tzSelect','lat','lon','setLatLon','useGeo','applyLocation','applyDT',
    'heptagramHour','heptagramPrev','heptagramNext','heptagramNow','prevDayCue','nextDayCue'
  ]);
  let renderGeneration = 0;
  let scheduled = false;
  let lastSignature = '';
  let lastResult = null;

  function normDeg(value) { const n = Number(value) || 0; return ((n % 360) + 360) % 360; }
  function signedDeg(value) { const n = normDeg(value); return n > 180 ? n - 360 : n; }
  function isPreviewing() { return /^Previewing\b/i.test(document.getElementById('heptagramHourLabel')?.textContent?.trim() || ''); }
  function zone() { return document.getElementById('tzSelect')?.value || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }

  function activeContext() {
    const context = window.RelphiPlanetaryHoursMoment?.read();
    return context ? {instant:new Date(context.instant),latitude:context.latitude,longitude:context.longitude,timeZone:context.timeZone} : null;
  }

  function eclipticLongitude(body, instant) {
    const A = window.Astronomy;
    if (!A) throw new Error('Astronomy Engine is unavailable.');
    if (body === 'Moon' && typeof A.EclipticGeoMoon === 'function') return normDeg(A.EclipticGeoMoon(instant).lon);
    return normDeg(A.Ecliptic(A.GeoVector(body, instant, true)).elon);
  }

  function altitude(body, instant, observer) {
    const A = window.Astronomy;
    const equator = A.Equator(body, instant, observer, true, true);
    return Number(A.Horizon(instant, observer, equator.ra, equator.dec, 'normal').altitude);
  }

  function signGender(longitude) { return Math.floor(normDeg(longitude) / 30) % 2 === 0 ? 'masculine' : 'feminine'; }

  function mercuryCondition(mercuryLongitude, sunLongitude) {
    const elongation = signedDeg(mercuryLongitude - sunLongitude);
    const oriental = elongation <= 0;
    return {
      sect: oriental ? 'diurnal' : 'nocturnal',
      gender: oriental ? 'masculine' : 'feminine',
      phase: oriental ? 'oriental / morning star' : 'occidental / evening star',
      elongation
    };
  }

  function calculate(context) {
    if (!window.Astronomy) throw new Error('Astronomy Engine is unavailable.');
    const observer = new window.Astronomy.Observer(context.latitude, context.longitude, 0);
    const longitudes = new Map();
    const positions = new Map();

    PLANETS.forEach(planet => {
      const longitude = eclipticLongitude(planet.body, context.instant);
      longitudes.set(planet.id, longitude);
      positions.set(planet.id, {
        id:planet.id,
        body:planet.body,
        longitude,
        signGender:signGender(longitude),
        altitude:altitude(planet.body, context.instant, observer)
      });
    });

    const mercury = mercuryCondition(longitudes.get('mercury'), longitudes.get('sun'));
    const sunAbove = positions.get('sun').altitude >= 0;
    const chartSect = sunAbove ? 'diurnal' : 'nocturnal';
    const sectLight = chartSect === 'diurnal' ? 'sun' : 'moon';
    const sectBenefic = chartSect === 'diurnal' ? 'jupiter' : 'venus';
    const sectMalefic = chartSect === 'diurnal' ? 'saturn' : 'mars';

    positions.forEach(position => {
      const definition = PLANET_BY_ID.get(position.id);
      position.sect = definition.sect === 'variable' ? mercury.sect : definition.sect;
      position.gender = definition.gender === 'variable' ? mercury.gender : definition.gender;
      position.above = position.altitude >= 0;
      position.ofSect = position.sect === chartSect;
      position.halb = position.sect === 'diurnal' ? position.above === sunAbove : position.above !== sunAbove;
      position.hayz = position.ofSect && position.halb && position.signGender === position.gender;
      position.isLight = position.id === sectLight;
      position.isBenefic = position.id === sectBenefic;
      position.isMalefic = position.id === sectMalefic;
    });

    return { chartSect, sunAbove, sectLight, sectBenefic, sectMalefic, mercury, positions };
  }

  // Sky Chart uses the same calculation without starting the Hours UI.
  window.RelphiSect = Object.freeze({ calculate });
  if (!/(^|\/)planetaryhours\.html$/.test(location.pathname) || window.__relphiPlanetaryHoursSectV1) return;
  window.__relphiPlanetaryHoursSectV1 = true;

  function ensureStyle() {
    if (document.getElementById('ph-sect-style-v1')) return;
    const style = document.createElement('style');
    style.id = 'ph-sect-style-v1';
    style.textContent = [
      '.ph-sect-line{grid-column:1/-1;min-width:0;width:100%;box-sizing:border-box;margin:.25rem 0 .1rem;color:#2f2a27;font-size:.85rem;line-height:1.35}',
      '.ph-sect-summary{display:grid;gap:.55rem;padding:.45rem .2rem;cursor:pointer;list-style:none}',
      '.ph-sect-summary::-webkit-details-marker{display:none}',
      '.ph-sect-summary:focus-visible{outline:2px solid #dc1f18;outline-offset:3px;border-radius:6px}',
      '.ph-sect-header{display:flex;align-items:center;justify-content:space-between;gap:.5rem}',
      '.ph-sect-heading{font-weight:900}',
      '.ph-sect-guide-label{font-weight:700;font-size:.8rem;display:flex;align-items:center;gap:.35rem}',
      '.ph-sect-guide-label::after{content:"";width:.45rem;height:.45rem;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);margin-bottom:.2rem}',
      '.ph-sect-line[open] .ph-sect-guide-label::after{transform:rotate(225deg);margin-bottom:-.15rem}',
      '.ph-sect-tokens{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.45rem .35rem}',
      '.ph-sect-planet{display:flex;align-items:center;justify-content:center;gap:.3rem;min-width:0;min-height:1.7rem}',
      '.ph-sect-glyph-host{display:inline-grid;place-items:center;width:1.35rem;height:1.35rem;flex:0 0 1.35rem}',
      '.ph-sect-glyph{display:block;width:100%;height:100%;overflow:visible}',
      '.ph-sect-planet-name{display:none;font-weight:850}',
      '.ph-sect-statuses{display:flex;flex-wrap:wrap;align-items:center;gap:.2em .4em;font-weight:800;min-width:0}',
      '.ph-sect-status{white-space:nowrap}',
      '.ph-sect-status-full{display:none}',
      '.ph-sect-status-short{display:inline}',
      '.ph-sect-line[open] .ph-sect-tokens{grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.35rem .8rem}',
      '.ph-sect-line[open] .ph-sect-planet{display:grid;grid-template-columns:1.35rem minmax(0,1fr);justify-content:start;gap:.1rem .4rem;border-bottom:1px solid rgba(31,27,24,.10);padding:.35rem 0}',
      '.ph-sect-line[open] .ph-sect-glyph-host{grid-row:1/3;align-self:center}',
      '.ph-sect-line[open] .ph-sect-planet-name{display:block}',
      '.ph-sect-line[open] .ph-sect-statuses{grid-column:2;font-size:.8rem}',
      '.ph-sect-line[open] .ph-sect-status-full{display:inline}',
      '.ph-sect-line[open] .ph-sect-status-short{display:none}',
      '.ph-sect-guide{padding:.65rem .2rem .25rem;border-top:1px solid rgba(31,27,24,.16);font-size:.85rem}',
      '.ph-sect-guide p{margin:0 0 .6rem;line-height:1.5}',
      '.ph-sect-key{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.5rem 1rem;margin:0}',
      '.ph-sect-key div{min-width:0}',
      '.ph-sect-key dt{font-weight:850;margin:0}',
      '.ph-sect-key dd{margin:.12rem 0 0;font-weight:400;line-height:1.45}',
      '@media(max-width:760px){.ph-sect-tokens{grid-template-columns:repeat(4,minmax(0,1fr))}.ph-sect-planet{justify-content:flex-start}}',
      '@media(max-width:340px){.ph-sect-tokens{grid-template-columns:repeat(3,minmax(0,1fr))}}'
    ].join('');
    document.head.appendChild(style);
  }

  const GUIDE = Object.freeze([
    ['L','Light','The governing luminary: Sun by day, Moon by night.'],
    ['B','Benefic','The benefic of sect: Jupiter by day, Venus by night.'],
    ['M','Malefic','The malefic of sect: Saturn by day, Mars by night.'],
    ['D','Diurnal','Mercury belongs to the day sect when oriental (morning star).'],
    ['N','Nocturnal','Mercury belongs to the night sect when occidental (evening star).'],
    ['S','Of sect','The planet belongs to the same sect as the chart.'],
    ['C','Contrary to sect','The planet belongs to the opposite sect.'],
    ['H','Halb','The planet occupies its preferred hemisphere: diurnal planets on the Sun’s side of the horizon; nocturnal planets on the opposite side.'],
    ['Y','Hayz','Of sect, in Halb, and in a sign of the planet’s traditional gender.']
  ]);

  function ensureLine() {
    let line = document.getElementById('phSectLine');
    const grid = document.querySelector('.ph-summary-grid-consolidated');
    if (!grid) return null;
    if (!line) {
      line = document.createElement('details');
      line.id = 'phSectLine';
      line.className = 'ph-sect-line';
      line.dataset.method = 'al-biruni';
      const summary = document.createElement('summary');
      summary.className = 'ph-sect-summary';
      const header = document.createElement('span');
      header.className = 'ph-sect-header';
      const heading = document.createElement('span');
      heading.className = 'ph-sect-heading';
      heading.textContent = 'Sect';
      const label = document.createElement('span');
      label.className = 'ph-sect-guide-label';
      label.textContent = 'Key & guide';
      header.append(heading,label);
      const tokens = document.createElement('span');
      tokens.className = 'ph-sect-tokens';
      summary.append(header,tokens);
      const guide = document.createElement('div');
      guide.className = 'ph-sect-guide';
      const intro = document.createElement('p');
      intro.textContent = 'Sect describes day and night teams. Day sect begins when the Sun is above the local horizon; night sect applies below it. The Sun, Jupiter and Saturn are diurnal; the Moon, Venus and Mars are nocturnal. Mercury changes sect.';
      const key = document.createElement('dl');
      key.className = 'ph-sect-key';
      GUIDE.forEach(([short,full,meaning])=>{
        const item = document.createElement('div');
        const term = document.createElement('dt');
        term.textContent = short + ' — ' + full;
        const definition = document.createElement('dd');
        definition.textContent = meaning;
        item.append(term,definition);
        key.append(item);
      });
      guide.append(intro,key);
      line.append(summary,guide);
    }
    const table = document.getElementById('tableSection');
    if (line.parentElement !== grid) {
      if (table && table.parentElement === grid) grid.insertBefore(line,table);
      else grid.appendChild(line);
    }
    return line;
  }

  function glyph(container, id, title, generation) {
    const registry = window.RelphiGlyphRegistry;
    const component = window.RelphiGlyphComponent;
    const entry = registry?.get(id) || registry?.resolve(id);
    if (!entry || !component?.draw) throw new Error('Canonical glyph unavailable: ' + id);
    const host = document.createElement('span');
    host.className = 'ph-sect-glyph-host';
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', entry.name);
    if (title) host.title = title;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('ph-sect-glyph');
    svg.setAttribute('viewBox', '-19 -19 38 38');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    host.appendChild(svg);
    container.appendChild(host);
    return Promise.resolve(component.draw(svg, entry.id, { radius:18, padding:0, color:'currentColor' })).then(() => {
      if (generation !== renderGeneration) host.remove();
    });
  }

  function status(container, full, short, title) {
    const item = document.createElement('span');
    item.className = 'ph-sect-status';
    if (title) item.title = title;
    const fullNode = document.createElement('span');
    fullNode.className = 'ph-sect-status-full';
    fullNode.textContent = full;
    const shortNode = document.createElement('span');
    shortNode.className = 'ph-sect-status-short';
    shortNode.textContent = short;
    item.append(fullNode, shortNode);
    container.appendChild(item);
  }

  function serializeSect(result) {
    if (!result?.positions) return '';
    const heading = result.chartSect === 'diurnal' ? 'Day Sect' : 'Night Sect';
    const tokens = PLANETS.map(definition => {
      const position = result.positions.get(definition.id);
      if (!position) return '';
      const parts = [PLANET_UNICODE[position.id] || position.body];
      if (position.isLight) parts.push('Light');
      if (position.isBenefic) parts.push('Benefic');
      if (position.isMalefic) parts.push('Malefic');
      if (position.id === 'mercury') parts.push(position.sect === 'diurnal' ? 'Diurnal' : 'Nocturnal');
      parts.push(position.ofSect ? 'Sect' : 'Contrary');
      if (position.halb) parts.push('Halb');
      if (position.hayz) parts.push('Hayz');
      return parts.join(' ');
    }).filter(Boolean);
    return [heading, ...tokens].join(' · ');
  }

  function selectionIntersectsSectLine() {
    const selection = window.getSelection?.();
    const line = document.querySelector('#phSectLine > summary');
    if (!selection || selection.isCollapsed || !selection.rangeCount || !line) return false;
    try { return selection.getRangeAt(0).intersectsNode(line); }
    catch (_) { return false; }
  }

  function htmlForCopy(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copySectSelection(event) {
    if (!event.clipboardData || !selectionIntersectsSectLine()) return;
    let result = lastResult;
    if (!result) {
      const context = activeContext();
      if (!context) return;
      try { result = calculate(context); }
      catch (_) { return; }
    }
    const text = serializeSect(result);
    if (!text) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.clipboardData.setData('text/plain', text);
    event.clipboardData.setData('text/html', htmlForCopy(text));
  }

  function planetToken(position, result, generation) {
    const token = document.createElement('span');
    token.className = 'ph-sect-planet';
    const jobs = [glyph(token, position.id, position.body, generation)];
    const name = document.createElement('span');
    name.className = 'ph-sect-planet-name';
    name.textContent = position.body;
    token.appendChild(name);
    const statuses = document.createElement('span');
    statuses.className = 'ph-sect-statuses';
    token.appendChild(statuses);

    if (position.isLight) status(statuses, 'Light', 'L', 'Sect light');
    if (position.isBenefic) status(statuses, 'Benefic', 'B', 'Benefic of sect');
    if (position.isMalefic) status(statuses, 'Malefic', 'M', 'Malefic of sect');
    if (position.id === 'mercury') status(statuses, position.sect === 'diurnal' ? 'Diurnal' : 'Nocturnal', position.sect === 'diurnal' ? 'D' : 'N', result.mercury.phase);
    status(statuses, position.ofSect ? 'Sect' : 'Contrary', position.ofSect ? 'S' : 'C', position.ofSect ? 'Of sect' : 'Contrary to sect');
    if (position.halb) status(statuses, 'Halb', 'H', 'In Halb');
    if (position.hayz) status(statuses, 'Hayz', 'Y', 'In Hayz');

    token.title = [
      position.body,
      position.isLight ? 'sect light' : '',
      position.isBenefic ? 'benefic of sect' : '',
      position.isMalefic ? 'malefic of sect' : '',
      position.id === 'mercury' ? result.mercury.phase : '',
      position.ofSect ? 'of sect' : 'contrary to sect',
      position.halb ? 'Halb' : '',
      position.hayz ? 'Hayz' : ''
    ].filter(Boolean).join(' · ');
    return { token, jobs };
  }

  async function render(force) {
    const line = ensureLine();
    if (!line || !window.Astronomy || !window.RelphiGlyphRegistry || !window.RelphiGlyphComponent?.draw) return;
    const context = activeContext();
    if (!context) return;
    const signature = [Math.floor(context.instant.getTime() / 15000), context.latitude.toFixed(5), context.longitude.toFixed(5), isPreviewing() ? 'preview' : 'active'].join('|');
    if (!force && signature === lastSignature) return;
    lastSignature = signature;

    const generation = ++renderGeneration;
    try {
      const result = calculate(context);
      lastResult = result;
      const tokens = line.querySelector('.ph-sect-tokens');
      tokens.replaceChildren();
      line.removeAttribute('title');
      const heading = line.querySelector('.ph-sect-heading');
      heading.textContent = result.chartSect === 'diurnal' ? 'Day Sect' : 'Night Sect';
      heading.title = result.sunAbove ? 'Sun above the local horizon' : 'Sun below the local horizon';
      const jobs = [];
      PLANETS.forEach(definition => {
        const built = planetToken(result.positions.get(definition.id), result, generation);
        tokens.appendChild(built.token);
        jobs.push(...built.jobs);
      });

      line.querySelector('summary').setAttribute('aria-label', 'Key and guide. ' + (result.chartSect === 'diurnal' ? 'Day sect. ' : 'Night sect. ') + PLANETS.map(definition => {
        const p = result.positions.get(definition.id);
        const parts = [p.body];
        if (p.isLight) parts.push('sect light');
        if (p.isBenefic) parts.push('benefic of sect');
        if (p.isMalefic) parts.push('malefic of sect');
        if (p.id === 'mercury') parts.push(result.mercury.sect, result.mercury.phase);
        parts.push(p.ofSect ? 'of sect' : 'contrary to sect');
        if (p.halb) parts.push('Halb');
        if (p.hayz) parts.push('Hayz');
        return parts.join(', ');
      }).join('. '));

      await Promise.allSettled(jobs);
      // The responsive grid wraps; never shrink glyphs or labels to fit.
    } catch (error) {
      console.error('[Relphi Planetary Hours Sect]', error);
      if (generation === renderGeneration) {
        line.querySelector('.ph-sect-heading').textContent = 'Sect unavailable';
        line.querySelector('.ph-sect-tokens').replaceChildren();
        line.title = String(error?.message || error);
      }
    }
  }

  function schedule(force) {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      setTimeout(() => { void render(Boolean(force)); }, 0);
    });
  }

  function observeAuthoritativeMoment() {
    const card = document.getElementById('phCurrentWheelCard');
    const label = document.getElementById('heptagramHourLabel');
    if (!window.MutationObserver) return;
    const observer = new MutationObserver(() => schedule(true));
    if (card) observer.observe(card, { attributes:true, attributeFilter:['href'] });
    if (label) observer.observe(label, { childList:true, characterData:true, subtree:true });
  }

  function start() {
    ensureStyle();
    ensureLine();
    observeAuthoritativeMoment();
    document.addEventListener('copy', copySectSelection, true);
    document.addEventListener('change', event => { if (WATCH_IDS.has(event.target?.id)) schedule(true); }, true);
    document.addEventListener('input', event => { if (WATCH_IDS.has(event.target?.id)) schedule(false); }, true);
    document.addEventListener('click', event => { if (WATCH_IDS.has(event.target?.id)) setTimeout(() => schedule(true), 40); }, true);
    schedule(true);
    setInterval(() => {
      if (document.getElementById('useSystem')?.checked !== false && !isPreviewing()) schedule(false);
    }, 15000);
  }

  window.RelphiPlanetaryHoursSect = Object.freeze({ calculate, render, serializeCopy:serializeSect });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once:true });
  else start();
})();
