'use strict';
(function(){
const cards=window.RELPHI_TAROT_CARDS||[];
const LOCKED_INTERPRETATION_DATA=window.RELPHI_LOCKED_INTERPRETATIONS||{cards:[]};
  function combineParallelTitles(left, right) {
    if (!left || !right || left === right) return left || right || '';
    const ofMatchLeft = left.match(/^(.+?) of (.+)$/);
    const ofMatchRight = right.match(/^(.+?) of (.+)$/);
    if (ofMatchLeft && ofMatchRight && ofMatchLeft[2] === ofMatchRight[2]) return `${ofMatchLeft[1]}/${ofMatchRight[1]} of ${ofMatchLeft[2]}`;
    if (ofMatchLeft && ofMatchRight && ofMatchLeft[1] === ofMatchRight[1]) return `${ofMatchLeft[1]} of ${ofMatchLeft[2]}/${ofMatchRight[2]}`;
    if (left === 'The High Priestess' && right === 'The Priestess') return 'The (High) Priestess';
    if (left === 'The Priestess' && right === 'The High Priestess') return 'The (High) Priestess';
    if (left.startsWith('The ') && right.startsWith('The ')) return `The ${left.slice(4)}/${right.slice(4)}`;
    if (left === 'Wheel of Fortune' && right === 'Fortune') return '(Wheel of) Fortune';
    if (left === 'Fortune' && right === 'Wheel of Fortune') return '(Wheel of) Fortune';
    if (right.startsWith('The ') && left && !left.startsWith('The ')) return `${left}/${right}`;
    return `${left}/${right}`;
  }
  function title(card) {
    if (!card) return '';
    const rwsName = card.systems?.golden_dawn_rws?.display_name || card.name || '';
    const thothName = card.systems?.thoth?.display_name || card.name || '';
    return combineParallelTitles(rwsName || card.name, thothName || card.name);
  }
  const ROMAN_TO_NUMBER = { I:1, II:2, III:3, IV:4, V:5, VI:6, VII:7, VIII:8, IX:9, X:10, XI:11, XII:12, XIII:13, XIV:14, XV:15, XVI:16, XVII:17, XVIII:18, XIX:19, XX:20, XXI:21 };
  const NUMBER_TO_ROMAN = Object.fromEntries(Object.entries(ROMAN_TO_NUMBER).map(([k,v]) => [v,k]));
  const RANK_NUMBERS = { Ace:1, Two:2, Three:3, Four:4, Five:5, Six:6, Seven:7, Eight:8, Nine:9, Ten:10 };
  const COURT_RANK_CODES = { Page:'C1', Princess:'C1', Knight:'C2', Prince:'C2', Queen:'C3', King:'C4' };
  const COURT_CODE_RANKS = { C1:['Page','Princess'], C2:['Knight','Prince'], C3:['Queen'], C4:['King'] };
  function titleNoThe(value) { return String(value || '').replace(/^The\s+/,''); }
  function normalizedTitle(card) { return title(card); }
  function rankNumber(card) {
    if (!card) return null;
    if (card.card_type === 'Major') {
      const n = Number(card.systems?.thoth?.number ?? card.systems?.golden_dawn_rws?.number);
      return Number.isFinite(n) ? n : null;
    }
    if (card.card_type === 'Ace') return 1;
    if (card.card_type === 'Pip') return RANK_NUMBERS[card.rank] || RANK_NUMBERS[card.rws_rank] || null;
    return null;
  }
  function rankRoman(card) { const n = rankNumber(card); return n != null ? NUMBER_TO_ROMAN[n] || String(n) : ''; }
  function courtRankCode(card) {
    if (card?.card_type !== 'Court') return '';
    const thoth = String(card.rank || '').trim();
    const rws = String(card.rws_rank || '').trim();
    return COURT_RANK_CODES[rws] || COURT_RANK_CODES[thoth] || '';
  }
  function rankKey(card) {
    if (card.card_type === 'Major') return 'Major';
    if (card.card_type === 'Ace') return 'Ace';
    return card.rank || '';
  }
  function normalizeSearch(value) {
    return String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim();
  }
  const LOCKED_CARD_INDEX = (() => {
    const index = new Map();
    const add = (key, value) => {
      const normalized = normalizeSearch(String(key || ''));
      if (normalized && !index.has(normalized)) index.set(normalized, value);
    };
    (LOCKED_INTERPRETATION_DATA.cards || []).forEach(item => {
      add(item.card_id, item);
      add(item.name, item);
      String(item.name || '').split('/').forEach(part => add(part.trim(), item));
      const eq = item.traditional_equivalent || {};
      Object.values(eq).forEach(value => add(value, item));
    });
    return index;
  })();
  function lockedCardData(card) {
    if (!card) return null;
    if(card.suit==='Pentacles'&&card.card_type==='Court')return LOCKED_INTERPRETATION_DATA.cards.find(item=>item.card_id===card.card_id)||null;
    const candidates = [];
    if (card.card_type === 'Court') {
      const suit = card.suit || (card.thoth_suit === 'Disks' ? 'Pentacles' : card.thoth_suit) || '';
      if (card.rws_rank && suit) candidates.push(`${card.rws_rank} of ${suit}`);
      if (card.systems?.golden_dawn_rws?.display_name) candidates.push(card.systems.golden_dawn_rws.display_name);
      if (card.systems?.thoth?.display_name) candidates.push(card.systems.thoth.display_name);
    }
    candidates.push(
      card.card_id,
      card.name,
      title(card),
      normalizedTitle(card),
      card.systems?.thoth?.display_name,
      card.systems?.golden_dawn_rws?.display_name,
      card.systems?.thoth?.title,
      card.systems?.golden_dawn_rws?.title
    );
    for (const candidate of candidates) {
      const match = LOCKED_CARD_INDEX.get(normalizeSearch(candidate));
      if (match) return match;
    }
    return null;
  }
  function lockedRelphiInterpretation(card) {
    return lockedCardData(card)?.relphi_derived_interpretation || '';
  }
  function cardSearchTokens(card) {
    const n = rankNumber(card), roman = rankRoman(card);
    const rwsName = card?.systems?.golden_dawn_rws?.display_name || card?.name || '';
    const thothName = card?.systems?.thoth?.display_name || card?.name || '';
    const aliases = [normalizedTitle(card), rwsName, thothName, titleNoThe(rwsName), titleNoThe(thothName), card?.name, card?.systems?.thoth?.title, card?.systems?.golden_dawn_rws?.title];
    if (n != null) aliases.push(String(n), roman, roman?.toLowerCase());
    if (card?.rank) aliases.push(card.rank); const courtCode = courtRankCode(card); if (courtCode) aliases.push(courtCode, courtCode.toLowerCase());
    const suitLetter = { Wands:'W', Cups:'C', Swords:'S', Pentacles:'P' }[card?.suit] || '';
    const suitAltLetter = card?.suit === 'Pentacles' ? 'D' : '';
    const rn = rankNumber(card);
    const rankShort = card?.card_type === 'Ace' ? 'A' : (card?.card_type === 'Pip' ? String(rn) : courtCode);
    if (rankShort && suitLetter) aliases.push(rankShort + suitLetter, suitLetter + rankShort, (rankShort + suitLetter).toLowerCase(), (suitLetter + rankShort).toLowerCase());
    if (rankShort && suitAltLetter) aliases.push(rankShort + suitAltLetter, suitAltLetter + rankShort, (rankShort + suitAltLetter).toLowerCase(), (suitAltLetter + rankShort).toLowerCase());
    if (card?.card_type === 'Ace') aliases.push('one', '1', 'I');
    if (card?.suit === 'Pentacles') aliases.push('Disks', thothName.replace(/Pentacles/g,'Disks'));
    return aliases.filter(Boolean).join(' ');
  }

function search(rawQuery,options={}){
const input=String(rawQuery||'').trim();const oldId=window.RelphiTarotIdentity.canonicalId(input);if(oldId!==input)return cards.filter(card=>card.card_id===oldId);
const oldTitle=cards.find(card=>card.suit==='Pentacles'&&normalizeSearch(card.systems?.thoth?.display_name?.replace(/Pentacles/g,'Disks'))===normalizeSearch(input));if(oldTitle)return [oldTitle];
const safeSearchStatement=options.statement||lockedRelphiInterpretation;
const sortCardsForDisplay=options.sort||(items=>items.slice().sort((a,b)=>searchDisplayOrder(a)-searchDisplayOrder(b)));
  function cardTypeBucket(card) {
    if (card.card_type === 'Major') return 0;
    if (card.card_type === 'Ace') return 1;
    if (card.card_type === 'Pip') return 2;
    if (card.card_type === 'Court') return 3;
    return 4;
  }
  function searchDisplayOrder(card) {
    return cardTypeBucket(card) * 1000 + displayOrder(card);
  }
  function exactTitleScore(card, q) {
    const values = [title(card), card.name, card.systems?.golden_dawn_rws?.display_name, card.systems?.thoth?.display_name, titleNoThe(title(card)), titleNoThe(card.name), titleNoThe(card.systems?.golden_dawn_rws?.display_name || ''), titleNoThe(card.systems?.thoth?.display_name || '')].filter(Boolean).map(normalizeSearch);
    return values.includes(q) ? 10000 : 0;
  }
  function exactFormulaScore(card, q) {
    return normalizeSearch(card.elemental_formula || '') === q ? 9500 : 0;
  }
  function moonClusterScore(card, q) {
    if (q !== 'moon') return 0;
    const t = normalizeSearch(title(card));
    if (t === 'the moon' || t === 'moon') return 9000;
    if (t.includes('high priestess')) return 8900;
    if (t.includes('chariot')) return 8800;
    return searchCorpus(card).includes('moon') ? 5000 - searchDisplayOrder(card) : 0;
  }
  function resultScore(card, q, terms) {
    const haystack = searchCorpus(card) + ' ' + normalizeSearch(cardSearchTokens(card));
    if (!terms.every(term => haystack.includes(term))) return -1;
    let score = 1000;
    score += exactTitleScore(card, q);
    score += exactFormulaScore(card, q);
    score += moonClusterScore(card, q);
    if (normalizeSearch(card.astrology?.planet || '') === q) score += 4200;
    if (normalizeSearch(card.astrology?.sign || '') === q) score += 3600;
    if (normalizeSearch(card.suit || '') === q || normalizeSearch(card.thoth_suit || '') === q) score += 1800;
    score -= searchDisplayOrder(card) / 10;
    return score;
  }
  function searchCorpus(card) {
    return normalizeSearch([
      title(card), card.name, card.card_id, card.card_type, card.arcana, card.suit, card.thoth_suit, card.rank, card.rws_rank,
      card.element, card.rank_element, card.elemental_formula, card.polarity, (card.tags || []).join(' '), (card.direct_themes || []).join(' '),
      JSON.stringify(card.astrology || {}), JSON.stringify(card.hebrew || {}), JSON.stringify(card.systems || {}),
      safeSearchStatement(card)
    ].filter(Boolean).join(' '));
  }
  function typedRankNumber(query) {
    const cleaned = String(query || '').trim().toLowerCase();
    const wordMap = { one: 1, ace: 1, aces: 1, two: 2, twos: 2, three: 3, threes: 3, four: 4, fours: 4, five: 5, fives: 5, six: 6, sixes: 6, seven: 7, sevens: 7, eight: 8, eights: 8, nine: 9, nines: 9, ten: 10, tens: 10 };
    if (/^(10|[1-9])$/.test(cleaned)) return Number(cleaned);
    const romanValue = ROMAN_TO_NUMBER[String(query || '').trim().toUpperCase()];
    if (romanValue) return romanValue;
    return wordMap[cleaned] || null;
  }
  function exactShorthandResults(raw) {
    const found = resolveCardToken(raw);
    return found ? [found] : [];
  }
  function courtRanksForCode(code) {
    return COURT_CODE_RANKS[code] ? code : null;
  }
  function suitFromLetter(letter) {
    return { W:'Wands', C:'Cups', S:'Swords', D:'Pentacles', P:'Pentacles' }[String(letter || '').toUpperCase()] || '';
  }
  function cardMatchesSuit(card, suit) {
    return card.suit === suit || (suit === 'Pentacles' && card.thoth_suit === 'Disks');
  }
  function resolveCardToken(raw) {
    const original = String(raw || '').trim();
    const q = original.toUpperCase().replace(/\s+/g, '');
    if (!q) return null;
    const suitMap = { W:'Wands', C:'Cups', S:'Swords', D:'Pentacles', P:'Pentacles' };
    const rankMap = { A:'Ace', '2':'Two', '3':'Three', '4':'Four', '5':'Five', '6':'Six', '7':'Seven', '8':'Eight', '9':'Nine', '10':'Ten' };
    const courtRanks = courtRanksForCode(q);
    if (courtRanks) return null;
    let m = q.match(/^(C[1-4])([WCSDP])$/);
    if (m) {
      const ranks = courtRanksForCode(m[1]); const suit = suitMap[m[2]];
      return cards.find(card => card.card_type === 'Court' && courtRankCode(card) === m[1] && cardMatchesSuit(card, suit)) || null;
    }
    m = q.match(/^([WCSDP])(C[1-4])$/);
    if (m) {
      const suit = suitMap[m[1]]; const ranks = courtRanksForCode(m[2]);
      return cards.find(card => card.card_type === 'Court' && courtRankCode(card) === m[2] && cardMatchesSuit(card, suit)) || null;
    }
    m = q.match(/^(10|[2-9]|A)([WCSDP])$/);
    if (m) return cards.find(card => rankKey(card) === rankMap[m[1]] && cardMatchesSuit(card, suitMap[m[2]])) || null;
    m = q.match(/^([WCSDP])(10|[2-9]|A)$/);
    if (m) return cards.find(card => rankKey(card) === rankMap[m[2]] && cardMatchesSuit(card, suitMap[m[1]])) || null;
    m = q.match(/^Q([WCSDP])$/);
    if (m) return cards.find(card => card.card_type === 'Court' && (card.rank || card.rws_rank) === 'Queen' && cardMatchesSuit(card, suitMap[m[1]])) || null;
    m = q.match(/^K([WCSDP])$/);
    if (m) return cards.find(card => card.card_type === 'Court' && courtRankCode(card) === 'C4' && cardMatchesSuit(card, suitMap[m[1]])) || null;
    const normalized = normalizeSearch(original);
    return cards.find(card => normalizeSearch(title(card)) === normalized || normalizeSearch(card.name) === normalized || normalizeSearch(card.systems?.thoth?.display_name) === normalized || normalizeSearch(titleNoThe(card.systems?.golden_dawn_rws?.display_name || '')) === normalized || normalizeSearch(titleNoThe(card.systems?.thoth?.display_name || '')) === normalized) || null;
  }
  function orderedCardTokenResults(raw) {
    const text = String(raw || '').trim();
    if (!/[\s,;]+/.test(text)) return [];
    const tokens = text.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
    if (tokens.length < 2) return [];
    const resolved = tokens.map(resolveCardToken);
    if (resolved.some(card => !card)) return [];
    const seen = new Set();
    return resolved.filter(card => { if (seen.has(card.card_id)) return false; seen.add(card.card_id); return true; });
  }
  function searchResults() {
    const raw = String(rawQuery||'').trim().replace(/^\//, '');
    const query = normalizeSearch(raw);
    if (!query) return [];
    const ordered = orderedCardTokenResults(raw);
    if (ordered.length) return ordered;
    const courtCode = courtRanksForCode(String(raw || '').trim().toUpperCase().replace(/\s+/g, ''));
    if (courtCode) return sortCardsForDisplay(cards.filter(card => card.card_type === 'Court' && courtRankCode(card) === courtCode));
    const exact = exactShorthandResults(raw);
    const terms = query.split(/\s+/).filter(Boolean);
    const rank = typedRankNumber(raw);
    if (rank != null) {
      return sortCardsForDisplay(cards.filter(card => rankNumber(card) === rank));
    }
    if (query.length === 1) return [];
    const scored = cards.map(card => ({ card, score: resultScore(card, query, terms) })).filter(item => item.score >= 0);
    if (exact.length) {
      exact.forEach(card => { const found = scored.find(item => item.card.card_id === card.card_id); if (found) found.score += 12000; else scored.push({ card, score: 12000 }); });
    }
    return scored.sort((a,b) => b.score - a.score || searchDisplayOrder(a.card) - searchDisplayOrder(b.card) || title(a.card).localeCompare(title(b.card))).map(item => item.card);
  }
  function displayOrder(card) {
    const suitOrder = { Wands: 100, Cups: 120, Swords: 140, Pentacles: 160 };
    if (card.card_type === 'Major') return rankNumber(card) ?? 0;
    const base = suitOrder[card.suit] ?? 200;
    return base + (rankNumber(card) || 0);
  }

return searchResults();}
window.RelphiTarotSearch=Object.freeze({search,title,normalize:normalizeSearch,tokens:cardSearchTokens,interpretation:lockedRelphiInterpretation});})();
