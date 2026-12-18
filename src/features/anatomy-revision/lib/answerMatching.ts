/**
 * Normalizes a typed answer: trims, lowercases, collapses internal
 * whitespace, and drops a leading article — fill-blank answers are often a
 * bare noun phrase ("femur") and students may reasonably type "the femur"
 * instead, which shouldn't count as a spelling mismatch.
 *
 * "the" goes wherever it falls. Names are written without it ("Transverse
 * ligament of atlas", "Distal Phalanges of Hand") and a student who types
 * "of the atlas" has named the same structure.
 *
 * A dash is one mark whatever its width and spacing: "C3 - C6" is "C3–C6".
 * Between two letters it is no mark at all: "sacro-iliac" is "sacroiliac".
 * Commas, colons and brackets separate words and nothing more: "trochanter,
 * femur" and "trochanter (femur)" are the same three words.
 */
export function normalize(value: string, inSingular = true): string {
  const words = value
    .toLowerCase()
    .replace(/[,:;()]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*[–—-]\s*/g, '-')
    // A hyphen inside a word is optional: "sacro-iliac" is "sacroiliac"
    // (student report, 7 Nov 2026). Between numbers it is a range and stays.
    .replace(/(?<=[a-z])-(?=[a-z])/g, '')
    .replace(/^(the|a|an)\s+/, '')
    .replace(/ the(?= )/g, '')
    .split(' ');
  return (inSingular ? words.map(singular) : words).join(' ');
}

/**
 * One word in its singular, so "malleoli" and "malleolus" are the same answer
 * (the owner's call, 11 Oct 2026). A plate that shows both ankles shows two
 * malleoli, and a student who says so has named the structure.
 *
 * It only has to be consistent, not good Latin: the typed answer and the
 * accepted one both pass through it, so "carpi" coming out as "carpus" costs
 * nothing. What it must NOT do is fold two different words together, which is
 * why "-um" is left alone (trapezium is a bone, trapezius a muscle) and why
 * the collision test in nameVariants.test.ts runs over these forms.
 */
export function singular(word: string): string {
  if (word.length < 5) return word;
  if (word === 'phalanges') return 'phalanx';
  if (word === 'foramina') return 'foramen';
  if (word.endsWith('ae')) return word.slice(0, -1);
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (/(?:ss|ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('i')) return `${word.slice(0, -1)}us`;
  if (/[^suia]s$/.test(word)) return word.slice(0, -1);
  return word;
}

/**
 * Edit distance where inserting, deleting or changing a letter costs one, and
 * so does swapping two neighbouring letters (optimal string alignment). The
 * swap is the commonest slip in a long Latin name, and a student who typed
 * "intretransversarii" got one letter wrong, not two (owner, 24 Oct 2026).
 */
export function editDistance(a: string, b: string, substitution = 1): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let twoBack: number[] = [];
  let prevRow = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const currentRow = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : substitution;
      let best = Math.min(prevRow[j] + 1, currentRow[j - 1] + 1, prevRow[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, twoBack[j - 2] + 1);
      currentRow.push(best);
    }
    twoBack = prevRow;
    prevRow = currentRow;
  }
  return prevRow[b.length];
}

/** An authored short form in capitals: "ACL", "ATFL", "ASIS", "MC1". */
const ABBREVIATION = /^[A-Z][A-Z0-9]{1,4}$/;

/**
 * Abduction and adduction are one letter apart and opposite movements
 * (student report, 10 Dec 2026: "Toe abduction" was marked right for plantar
 * interossei, which adduct). Abductor and adductor hallucis, or pollicis,
 * are likewise different muscles. So the one-letter slip is never forgiven
 * between the two: true when one side says ab- where the other says ad-.
 * A misspelling that is neither ("adbuction") is left to the usual rules.
 */
export function swapsAbductionAndAdduction(a: string, b: string): boolean {
  const count = (value: string, prefix: 'ab' | 'ad') => (value.toLowerCase().match(new RegExp(`\\b${prefix}duct`, 'g')) ?? []).length;
  const aAb = count(a, 'ab');
  const aAd = count(a, 'ad');
  const bAb = count(b, 'ab');
  const bAd = count(b, 'ad');
  return (aAb > bAb && bAd > aAd) || (aAd > bAd && bAb > aAb);
}

/**
 * How long a name has to be, in letters, before two slips are forgiven
 * rather than one (the owner's call, 8 Nov 2026, after "Interroseous
 * sacroiliac ligament" was marked wrong). A long Latin name is where a
 * student who knows the structure misspells it twice; a short one is where
 * two letters can make it a different structure.
 */
export const LONG_NAME_LETTERS = 20;

const digitsOf = (value: string) => value.replace(/\D/g, '');

/**
 * Whether a typed answer is the key misspelt twice in its long words: word
 * for word, one slip of any kind in any word, or two in a word of eight
 * letters or more where neither is a changed letter — a letter doubled,
 * dropped or swapped with its neighbour, which is how a long Latin word is
 * misspelt ("interroseous" is interosseous). Two changed letters are how two
 * structures differ: "internal" and "external", "metacarpal" and
 * "metatarsal", "minimus" and "maximus" stay wrong.
 */
function twoSlipsInLongWords(input: string, key: string): boolean {
  if (key.replace(/[^a-z]/g, '').length < LONG_NAME_LETTERS || digitsOf(key) !== digitsOf(input)) return false;
  const typed = input.split(' ');
  const words = key.split(' ');
  if (typed.length !== words.length) return false;
  let total = 0;
  for (let i = 0; i < words.length; i += 1) {
    const slips = editDistance(typed[i], words[i]);
    if (slips <= 1) total += slips;
    else if (words[i].length >= 8 && editDistance(typed[i], words[i], 2) <= 2) total += 2;
    else return false;
  }
  return total <= 2;
}

/**
 * Checks a typed answer against a list of accepted strings, tolerant of a
 * single-character typo (insertion, deletion, or substitution) so students
 * aren't marked wrong for one mistyped letter. An answer of LONG_NAME_LETTERS
 * or more is allowed two where both fall in long words (twoSlipsInLongWords),
 * and its numbers are the key's exactly: a slip is a misspelling, never a
 * different level or digit.
 */
export function isAnswerMatch(input: string, accepted: string[], maxDistance = 1): boolean {
  const normalizedInput = normalize(input);
  if (!normalizedInput) return false;
  const inputInAnyOrder = wordsInAnyOrder(normalizedInput);
  return accepted.some((candidate) => {
    const key = normalize(candidate);
    if (swapsAbductionAndAdduction(normalizedInput, key)) return false;
    // An abbreviation is exact or wrong: one letter is the whole difference
    // between ACL and PCL, MCL and LCL, ATFL and PTFL (found 16 Dec 2026).
    if (ABBREVIATION.test(candidate.trim())) return normalizedInput === key;
    if (editDistance(normalizedInput, key) <= maxDistance || twoSlipsInLongWords(normalizedInput, key)) return true;
    const keyInAnyOrder = wordsInAnyOrder(key);
    if (editDistance(inputInAnyOrder, keyInAnyOrder) <= maxDistance || twoSlipsInLongWords(inputInAnyOrder, keyInAnyOrder)) return true;
    // One slip judged on the letters as typed, before singular() (student
    // report, 5 Dec 2026): "spinales" for "spinalis" is one letter, but
    // singular() made it "spinale", two away. Same tolerance, so no new pair
    // of names can meet that the forms above didn't already let meet.
    return editDistance(normalize(input, false), normalize(candidate, false)) <= maxDistance;
  });
}

/**
 * The same words in alphabetical order. WORD ORDER IS NOT THE ANSWER (the
 * owner's call, 22 Nov 2026, after "Sacroiliac interosseous ligament" and
 * "Interosseous intercuneiform ligament" were marked wrong): a ligament named
 * by where it runs and what kind it is gets written both ways round, in
 * lectures and in textbooks. The same words in another order never name a
 * different structure in this dataset; the collision test in
 * nameVariants.test.ts holds that true.
 */
export function wordsInAnyOrder(normalized: string): string {
  return normalized.split(' ').sort().join(' ');
}

/** Words that say which of a pair, and so take the rest of their partner's name. */
const POSITION = /^(?:proximal|distal|medial|lateral|anterior|posterior|superior|inferior|middle|internal|external|upper|lower)$/i;
/** A plural the members of a list share: "alar and apical ligaments". */
const SHARED_NOUN = /^(?:joints|fossae|ligaments|phalanges)$/i;
/** The second of two muscles named by what tells them apart: "fibularis longus and brevis". */
const DISTINGUISHER = /^(?:brevis|longus|minor|major|medius|minimus|maximus|magnus|anterior|posterior)$/i;
/** A phrase, not a thing: "between the occipital condyles and the superior articular facets". */
const PHRASE = /^(?:between|around|above|below|via|at|on|in|of|with)\b/i;

/**
 * The separate things an authored answer names, one per box: "Gluteus
 * medius/minimus" is two muscles, "Sartorius, gracilis, semitendinosus" is
 * three, "gluteal tuberosity" is one. A blank with several is answered in
 * several boxes (the owner's call, 9 Oct 2026) rather than by typing the
 * list, punctuation and all, into one.
 *
 * Lists split at commas, "and" and slashes, and a member written short takes
 * the words it shares with its partner: "medius/minimus" share "Gluteus",
 * "proximal and distal tibiofibular joints" share the joints, "fibularis
 * longus and brevis" share the muscle. Nothing is borrowed without one of
 * those cues — "trapezius and rhomboid minor" is not a trapezius minor.
 * "…and other short external rotators" names nothing to type and is dropped,
 * and an answer that turns out to be a phrase is left whole.
 */
export function answerItems(answer: string): string[] {
  const items: string[] = [];
  for (const listed of answer.replace(/\s+all$/i, '').split(/,\s*/)) {
    const [left, right, ...more] = listed.split(/\s+(?:and|&)\s+/);
    let pair: string[];
    if (right === undefined || more.length) pair = [listed];
    else if (/^other\b/i.test(right)) pair = [left];
    else {
      const l = left.split(' ');
      const r = right.split(' ');
      if (l.length === 1 && r.length > 1 && POSITION.test(left)) pair = [[left, ...r.slice(1)].join(' '), right];
      else if (l.length === 1 && r.length > 1 && SHARED_NOUN.test(r[r.length - 1])) pair = [`${left} ${r[r.length - 1]}`, right];
      else if (r.length === 1 && l.length > 1 && DISTINGUISHER.test(right)) pair = [left, [...l.slice(0, -1), right].join(' ')];
      else pair = [left, right];
    }
    for (const part of pair) {
      const [first, ...alternatives] = part.split('/');
      // "ribs 1–8/9" is one range written two ways, not two things.
      if (!alternatives.length || alternatives.some((a) => !/^[a-z]/i.test(a))) {
        items.push(part);
        continue;
      }
      const head = first.split(' ').slice(0, -1).join(' ');
      // "middle/proximal phalanges": the short one is first, and takes the tail.
      const tail = alternatives[alternatives.length - 1].split(' ').slice(1).join(' ');
      items.push(!head && tail ? `${first} ${tail}` : first, ...alternatives.map((a) => (a.includes(' ') || !head ? a : `${head} ${a}`)));
    }
  }
  // "Anterior talofibular, calcaneofibular and posterior talofibular
  // ligaments": the noun the list ends on belongs to every member of it.
  const noun = items[items.length - 1]?.match(/ (ligaments?|joints|fossae|phalanges)$/i)?.[1];
  const named = noun ? items.map((item) => (item.split(' ').length <= 2 && !/ (?:ligaments?|joints?|fossae?|phalanges)$/i.test(item) ? `${item} ${noun}` : item)) : items;
  const seen = new Set<string>();
  const distinct = named
    .map((item) => item.trim().replace(/^the\s+/i, ''))
    .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
  return distinct.some((item) => PHRASE.test(item)) ? [answer] : distinct;
}

/**
 * What a box takes for one item: the item, the gym's word for the muscle, and
 * the name without the noun that only says what kind of thing it is.
 */
export function itemVariants(item: string): string[] {
  const variants = new Set([item, item.replace(/\bgluteus\b/gi, 'glute')]);
  for (const variant of [...variants]) variants.add(variant.replace(/ (?:ligaments?|muscles?)$/i, ''));
  return [...variants].filter(Boolean);
}
