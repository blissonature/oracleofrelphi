// Shared Vocab placement language, extracted from the Sky Card Vocab owner.
(function(){
'use strict';
const HOUSE_MENU_DESCRIPTIONS=['','self, body, approach','money, possessions, worth','communication, siblings, local life','home, family, roots','pleasure, creativity, children','work, health, routine','partners, bonds, agreements','loss, death, other people’s resources','travel, belief, higher learning','career, reputation, public life','friends, groups, hopes','solitude, sorrow, hidden things'];
const SIGN_REFERENTS={
  Aries:'initiative, directness, courage, impulse, and beginning',
  Taurus:'embodiment, value, pleasure, endurance, and material continuity',
  Gemini:'writing, speech, learning, information exchange, and interpretation',
  Cancer:'care, protection, memory, belonging, and attachment',
  Leo:'radiance, creativity, pride, loyalty, and recognition',
  Virgo:'discernment, service, refinement, repair, and usefulness',
  Libra:'relationship, balance, fairness, dialogue, and mutual recognition',
  Scorpio:'intensity, secrecy, survival, bonding, and emotional truth',
  Sagittarius:'the search for meaning, greater aspirations, worldview, and the bigger picture',
  Capricorn:'structure, responsibility, endurance, mastery, and worldly form',
  Aquarius:'systems, reform, collective intelligence, detachment, and future orientation',
  Pisces:'surrender, imagination, compassion, permeability, and release'
};
const PLACEMENT_REFERENTS={
  sun:'identity',
  moon:'feelings and emotional needs',
  mercury:'thought and communication',
  venus:'values, affection, attraction, and relating',
  mars:'drive, assertion, conflict, and action',
  jupiter:'growth, meaning, opportunity, and expansion',
  saturn:'structure, limits, responsibility, and time',
  uranus:'disruption',
  neptune:'imagination, ideals, permeability, and surrender',
  pluto:'power, depth, elimination, and transformation',
  chiron:'wound',
  asc:'immediate presentation and the way life is entered',
  dsc:'partnership and encounters with the other',
  mc:'public visibility',
  ic:'foundation for home and family',
  'north-node':'growth through unfamiliar experience',
  'south-node':'familiar and inherited patterns',
  lilith:'instinctive autonomy and refusal',
  'asteroid-lilith':'equality',
  'part-of-fortune':'fortune and openings',
  'part-of-spirit':'intention, choice, and purposeful action',
  'part-of-eros':'desire, attraction, and affection',
  'part-of-necessity':'obligation, constraint, and necessity',
  'part-of-courage':'courage, initiative, and facing adversity',
  'part-of-victory':'success, achievement, and favorable outcomes',
  'part-of-nemesis':'consequences, limits, and reversals',
  vertex:'consequential encounters',
  'anti-vertex':'what becomes accessible through the back door',
  child:'children',
  hidalgo:'independence',
  victoria:'victory',
  daphne:'self-preservation through transformation',
  vesta:'devotion'
};
// Compact display forms of the placement vocabulary, not UHN correspondences.
const PLANET_SHORT=Object.freeze({sun:'identity',moon:'feelings and emotions',mercury:'thought and communication',venus:'values and attraction',mars:'drive and assertion',jupiter:'growth and opportunity',saturn:'structure and responsibility',uranus:'disruption',neptune:'imagination and surrender',pluto:'power and transformation'});
const ASPECT_REFERENTS={
  conjunction:'union',
  'semi-sextile':'accommodation',
  octile:'focused friction',
  sextile:'cooperative opening',
  quintile:'creative pattern-making',
  square:'activating pressure',
  trine:'low-resistance flow',
  'tri-octile':'accumulated friction',
  'bi-quintile':'refined creative pattern-making',
  quincunx:'continuing adjustment',
  opposition:'polarity'
};
const ELEMENT_REFERENTS=Object.freeze({Fire:'action and desire',Water:'feeling and attachment',Air:'thought and language',Earth:'material resources'});
const leads=Object.freeze({sign:' is in ',house:' in '});
const capitalizeStart=value=>String(value||'').replace(/[A-Za-z]/,letter=>letter.toUpperCase());
function placementReferent(placement){
 const key=String(placement||'').trim().toLowerCase().replace(/[\s_]+/g,'-');
 const canonical={ascendant:'asc',rising:'asc',descendant:'dsc',midheaven:'mc','medium-coeli':'mc','imum-coeli':'ic',antivertex:'anti-vertex',avx:'anti-vertex'}[key]||key;
 return PLACEMENT_REFERENTS[canonical]||'';
}
function phrase(placement,sign,house){
 const p=placementReferent(placement)||String(placement||'').toLowerCase();
 const z=SIGN_REFERENTS[sign]||'zodiacal setting';
 const h=house?(HOUSE_MENU_DESCRIPTIONS[Number(house)]||'life area'):'';
 return capitalizeStart(p)+leads.sign+z+(h?leads.house+h:'')+'.';
}
window.RelphiPlacementVocab=Object.freeze({placement:Object.freeze(PLACEMENT_REFERENTS),planetShort:PLANET_SHORT,sign:Object.freeze(SIGN_REFERENTS),house:Object.freeze(HOUSE_MENU_DESCRIPTIONS),aspect:Object.freeze(ASPECT_REFERENTS),element:ELEMENT_REFERENTS,leads,capitalizeStart,placementReferent,phrase});
})();
