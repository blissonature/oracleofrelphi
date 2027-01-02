// Planetary Calendar owns the selected instant and renders the individual tiles.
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
  function normDeg(value) { const n = Number(value) || 0; return ((n % 360) + 360) % 360; }
  function signedDeg(value) { const n = normDeg(value); return n > 180 ? n - 360 : n; }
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


  function labels(position) {
    const parts = [];
    if (position.isLight) parts.push('Light');
    if (position.isBenefic) parts.push('Benefic');
    if (position.isMalefic) parts.push('Malefic');
    if (position.id === 'mercury') parts.push(position.sect === 'diurnal' ? 'Diurnal' : 'Nocturnal');
    parts.push(position.ofSect ? 'Sect' : 'Contrary');
    if (position.halb) parts.push('Halb');
    if (position.hayz) parts.push('Hayz');
    return parts;
  }

  function serializeSect(result) {
    if (!result?.positions) return '';
    const heading = result.chartSect === 'diurnal' ? 'Day Sect' : 'Night Sect';
    const tokens = PLANETS.map(definition => {
      const position = result.positions.get(definition.id);
      if (!position) return '';
      return [PLANET_UNICODE[position.id] || position.body, ...labels(position)].join(' ');
    }).filter(Boolean);
    return [heading, ...tokens].join(' · ');
  }

  function selectionIntersectsSectLine() {
    const selection = window.getSelection?.();
    const line = document.getElementById('phSectLine');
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
    const text = document.getElementById('phSectLine').dataset.copy;
    if (!text) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.clipboardData.setData('text/plain', text);
    event.clipboardData.setData('text/html', htmlForCopy(text));
  }


  document.addEventListener('copy', copySectSelection, true);
  // Both tools consume the same calculation; the legacy name remains an API alias.
  window.RelphiSect = window.RelphiPlanetaryHoursSect = Object.freeze({calculate, labels, serializeCopy:serializeSect});
})();
