import { describe, it, expect } from 'vitest';
import { acceptedVariantsFor, gradeTypedSlots, matchesSlot, normalizeForGrading } from '../oinaAnswer';
import { actionsConflict, conflictsWith, revealedSlotAnswer, stripHeadPrefix } from '../oinaValues';
import { ALL_STRUCTURES } from '../../data/seed';
import { isMuscle } from '../../types/structure';

const slotFor = (raw: string) => acceptedVariantsFor('origin', raw);
const grade = (input: string, raw: string) => matchesSlot(input, slotFor(raw));

describe('normalizeForGrading', () => {
  it('folds what a student cannot type', () => {
    expect(normalizeForGrading('Spinous processes C7–T12')).toBe('spinous processes c7-t12');
    expect(normalizeForGrading('Sternum & costal cartilages 1–6')).toBe('sternum and costal cartilages 1-6');
    expect(normalizeForGrading("Gerdy's tubercle")).toBe('gerdys tubercle');
    expect(normalizeForGrading('  The   Ischial  Tuberosity ')).toBe('ischial tuberosity');
  });
});

describe('typed answer matching', () => {
  it('accepts a one-character typo', () => {
    expect(grade('ischial tuberocity', 'Ischial tuberosity')).toBe(true);
    expect(grade('linea aspara of the femur', 'Short head: linea aspera of the femur')).toBe(true);
  });

  it('accepts either site of a value that names two', () => {
    const raw = 'Long head: supraglenoid tubercle & adjacent glenoid labrum';
    expect(grade('supraglenoid tubercle', raw)).toBe(true);
    expect(grade('Supraglenoid tubercle and adjacent glenoid labrum', raw)).toBe(true);
    expect(grade('costal cartilages 1-6', 'Sternocostal head: sternum & costal cartilages 1–6')).toBe(true);
  });

  it('accepts an abbreviation, and an answer that omits one', () => {
    expect(grade('ASIS', 'Anterior superior iliac spine (ASIS)')).toBe(true);
    expect(grade('anterior superior iliac spine', 'Anterior superior iliac spine (ASIS)')).toBe(true);
  });

  it('tolerates one extra word of context but not a whole other attachment', () => {
    expect(grade('supraglenoid tubercle of the scapula', 'Supraglenoid tubercle')).toBe(true);
    expect(grade("Iliotibial band (inserting into the lateral tibial condyle — Gerdy's tubercle)", 'Lateral condyle of tibia')).toBe(false);
  });

  it('is word-order independent', () => {
    expect(grade('femur, linea aspera of the', 'Short head: linea aspera of the femur')).toBe(true);
  });

  /**
   * The cases that killed the obvious implementation (an edit-distance
   * tolerance scaled by string length): every one of these differs from the
   * expected answer by one or two characters, and every one is a different
   * place in the body.
   */
  it('rejects a different attachment that differs by one word or one character', () => {
    expect(grade('lesser trochanter of the femur', 'Greater trochanter of the femur')).toBe(false);
    expect(grade('infraspinous fossa of scapula', 'Supraspinous fossa of scapula')).toBe(false);
    expect(grade('base of 3rd metacarpal', 'Base of 2nd metacarpal')).toBe(false);
    expect(grade('base of 1st metacarpal', 'Base of 1st metatarsal')).toBe(false);
    expect(grade('spinous processes C7-T1', 'Spinous processes C7–T12')).toBe(false);
    expect(grade('tendons of flexor digitorum profundus', 'Tendons of flexor digitorum longus')).toBe(false);
    expect(grade('anterior superior iliac spine', 'Anterior Inferior Iliac Spine (AIIS)')).toBe(false);
    expect(grade('transverse processes of the cervical and lumbar vertebrae', 'Spinous processes of the cervical and lumbar vertebrae')).toBe(false);
  });

  it('rejects an empty or unrelated answer', () => {
    expect(grade('', 'Ischial tuberosity')).toBe(false);
    expect(grade('   ', 'Ischial tuberosity')).toBe(false);
    expect(grade('the femur', 'Ischial tuberosity')).toBe(false);
  });

  it('accepts a nerve named without the word "nerve"', () => {
    expect(matchesSlot('musculocutaneous', acceptedVariantsFor('nerve', 'Musculocutaneous nerve'))).toBe(true);
    expect(matchesSlot('femoral nerve', acceptedVariantsFor('nerve', 'Femoral nerve'))).toBe(true);
    expect(matchesSlot('obturator nerve', acceptedVariantsFor('nerve', 'Femoral nerve'))).toBe(false);
  });
});

/**
 * The invariant the whole grader exists to hold: no authored attachment may
 * ever grade as a correct answer for a different one. The exceptions below
 * are pairs that name the same site in two wordings — accepting those is
 * correct behaviour, and each is listed explicitly so that a regression
 * shows up as a new entry rather than a silently larger number.
 */
const SAME_SITE_DIFFERENT_WORDING = new Set([
  'Iliotibial band (inserting into the lateral tibial condyle — Gerdy\'s tubercle) <= Iliotibial band (ITB)',
  'Coronoid process & ulnar tuberosity <= Coronoid process of ulna',
  'Medial & lateral femoral condyles <= Lateral surface of the lateral femoral condyle',
  'Posterior surface of radius <= Posterior surfaces of ulna and radius',
  'Posterior surface of ulna <= Posterior surfaces of ulna and radius',
  // "Digits" names no limb, and on a foot question the digits are toes
  // (canonicalDigits): the hand's wording, typed for the foot, is right.
  'Distal phalanges of toes 2–5 <= Distal phalanges of digits 2–5',
  'Middle phalanges of toes 2–5 <= Middle phalanges of digits 2–5',
]);

describe('no authored attachment grades as another', () => {
  it('holds across every pair in the dataset', () => {
    const raws = new Map<string, string>();
    for (const m of ALL_STRUCTURES.filter(isMuscle)) {
      for (const v of [...m.origin, ...m.insertion]) raws.set(stripHeadPrefix(v), v);
    }
    const canonicals = [...raws.keys()];

    const unexpected: string[] = [];
    for (const expected of canonicals) {
      const accepted = slotFor(raws.get(expected)!);
      for (const typed of canonicals) {
        if (expected === typed) continue;
        if (conflictsWith(expected, typed)) continue; // already known to name the same site
        if (!matchesSlot(typed, accepted)) continue;
        const key = `${expected} <= ${typed}`;
        if (!SAME_SITE_DIFFERENT_WORDING.has(key)) unexpected.push(key);
      }
    }
    expect(unexpected).toEqual([]);
  });
});

describe('gradeTypedSlots', () => {
  const slots = [
    { label: 'Origin 1 of 2', accepted: slotFor('Long head: ischial tuberosity') },
    { label: 'Origin 2 of 2', accepted: slotFor('Short head: linea aspera of the femur') },
  ];

  it('accepts the two heads in either order', () => {
    expect(gradeTypedSlots(['ischial tuberosity', 'linea aspera of the femur'], slots).allCorrect).toBe(true);
    expect(gradeTypedSlots(['linea aspera of the femur', 'ischial tuberosity'], slots).allCorrect).toBe(true);
  });

  it('marks the question wrong but reports which slot was missed', () => {
    const result = gradeTypedSlots(['ischial tuberosity', ''], slots);
    expect(result.allCorrect).toBe(false);
    expect(result.slotCorrect).toEqual([true, false]);
    expect(result.correctCount).toBe(1);
  });

  it('never lets one input satisfy two slots', () => {
    const result = gradeTypedSlots(['ischial tuberosity', 'ischial tuberosity'], slots);
    expect(result.slotCorrect).toEqual([true, false]);
    expect(result.matchedInputIndex[0]).toBe(0);
    expect(result.matchedInputIndex[1]).toBeNull();
  });

  /** Guards the first-fit shortcut in gradeTypedSlots — see its doc comment. */
  it('has no muscle whose own values could match each other', () => {
    const ambiguous: string[] = [];
    for (const m of ALL_STRUCTURES.filter(isMuscle)) {
      for (const field of ['origin', 'insertion'] as const) {
        const values = [...new Set(m[field].map(stripHeadPrefix))];
        for (const a of values) {
          for (const b of values) {
            if (a !== b && matchesSlot(b, slotFor(a))) ambiguous.push(`${m.id}.${field}: ${a} <= ${b}`);
          }
        }
      }
    }
    expect(ambiguous).toEqual([]);
  });
});

describe('clinical synonyms for attachment sites', () => {
  const insertion = (input: string, raw: string) => matchesSlot(input, acceptedVariantsFor('insertion', raw));

  it('accepts pes anserinus however the shared insertion was authored', () => {
    // Sartorius, gracilis and semitendinosus share one site and the dataset
    // spells it three ways; a student types the clinical name for all three.
    expect(insertion('pes anserinus', 'Proximal medial surface of the tibia at the pes anserinus')).toBe(true);
    expect(insertion('pes anserinus', 'Proximal medial surface of the tibia (pes anserinus)')).toBe(true);
    expect(insertion('pes anserinus', 'Medial surface of tibia (pes anserinus)')).toBe(true);
  });

  it('accepts either name for the same tendon, fascia, groove or aponeurosis', () => {
    expect(insertion('Achilles tendon', 'Calcaneus via Achilles tendon')).toBe(true);
    expect(insertion('calcaneal tendon', 'Calcaneus via Achilles tendon')).toBe(true);
    expect(insertion('bicipital groove', 'Lateral lip of intertubercular sulcus')).toBe(true);
    expect(insertion('bicipital tuberosity', 'Radial tuberosity')).toBe(true);
    expect(insertion('iliotibial tract', 'Iliotibial band (ITB)')).toBe(true);
    expect(insertion('lacertus fibrosus', 'Bicipital aponeurosis')).toBe(true);
    expect(matchesSlot('lumbodorsal fascia', acceptedVariantsFor('origin', 'Thoracolumbar fascia'))).toBe(true);
  });

  it('does not accept a part for the whole, or an unrelated site', () => {
    // Gerdy's tubercle sits ON the lateral condyle; it is the right answer for
    // tensor fasciae latae and a narrower one than extensor digitorum longus's
    // origin asks for, so it is not a global synonym.
    expect(matchesSlot("Gerdy's tubercle", acceptedVariantsFor('origin', 'Lateral condyle of tibia'))).toBe(false);
    expect(insertion('pes anserinus', 'Ischial tuberosity')).toBe(false);
  });

  it('never displaces the authored phrasing', () => {
    const variants = acceptedVariantsFor('insertion', 'Calcaneus via Achilles tendon');
    expect(variants[0]).toBe('Calcaneus via Achilles tendon');
    expect(insertion('calcaneus via Achilles tendon', 'Calcaneus via Achilles tendon')).toBe(true);
  });
});

describe('other names for the same digit (24 Oct 2026)', () => {
  const grades = (input: string, raw: string, limb: 'hand' | 'foot') => matchesSlot(input, acceptedVariantsFor('insertion', raw, limb));

  it('accepts every name for the big toe, and not the thumb', () => {
    const fhl = 'Distal phalanx of big toe';
    for (const input of [
      'distal phalanx of the hallux',
      'distal phalanx of great toe',
      'distal phalanx of first toe',
      'distal phalanx of 1st digit',
      'distal phalanx of toe 1',
      'distal phalanx of digit I',
    ]) {
      expect(grades(input, fhl, 'foot'), input).toBe(true);
    }
    expect(grades('distal phalanx of the thumb', fhl, 'foot')).toBe(false);
    // A part for the whole is still not the answer.
    expect(grades('distal phalanx', fhl, 'foot')).toBe(false);
  });

  it('accepts every name for the thumb, and not the big toe', () => {
    const fpl = 'Distal phalanx of the thumb';
    expect(grades('distal phalanx of pollex', fpl, 'hand')).toBe(true);
    expect(grades('distal phalanx of digit 1', fpl, 'hand')).toBe(true);
    expect(grades('distal phalanx of big toe', fpl, 'hand')).toBe(false);
  });

  it('reads "digit 1" on the muscle\'s own limb', () => {
    const ehb = 'Proximal phalanx of digit 1';
    expect(grades('proximal phalanx of hallux', ehb, 'foot')).toBe(true);
    expect(grades('proximal phalanx of digit 1', ehb, 'foot')).toBe(true);
    expect(grades('proximal phalanx of thumb', ehb, 'foot')).toBe(false);
  });

  it('accepts the lesser digits however they are numbered', () => {
    const fdp = 'Distal phalanges of digits 2–5';
    for (const input of [
      'distal phalanges of fingers 2-5',
      'distal phalanges of medial four fingers',
      'distal phalanges of digits 2 to 5',
      'distal phalanges of 2nd-5th digits',
      'distal phalanges of digits II-V',
    ]) {
      expect(grades(input, fdp, 'hand'), input).toBe(true);
    }
    expect(grades('distal phalanges of toes 2-5', fdp, 'hand')).toBe(false);
    expect(grades('distal phalanges of lateral four fingers', fdp, 'hand')).toBe(false);
    expect(grades('distal phalanges of lesser toes', 'Distal phalanges of toes 2–5', 'foot')).toBe(true);
  });

  it('accepts the little finger and ordinal bones by name', () => {
    expect(grades('proximal phalanx of little finger', 'Proximal phalanx of digit 5', 'hand')).toBe(true);
    expect(grades('proximal phalanx of little toe', 'Proximal phalanx of digit 5', 'hand')).toBe(false);
    expect(grades('base of first metatarsal', 'Base of 1st metatarsal', 'foot')).toBe(true);
    expect(grades('base of metatarsal 1', 'Base of 1st metatarsal', 'foot')).toBe(true);
    expect(grades('base of second metatarsal', 'Base of 1st metatarsal', 'foot')).toBe(false);
  });

  it('accepts a fraction in words', () => {
    expect(matchesSlot('medial third of the clavicle', slotFor('Medial 1/3 clavicle'))).toBe(true);
    expect(matchesSlot('lateral third of the clavicle', slotFor('Medial 1/3 clavicle'))).toBe(false);
    expect(matchesSlot('lateral third of the clavicle', slotFor('Lateral 1/3 clavicle'))).toBe(true);
  });
});

describe('every way of naming each digit', () => {
  const forms = (limb: 'hand' | 'foot', n: number): string[] => {
    const ord = ['', 'first', 'second', 'third', 'fourth', 'fifth'][n];
    const num = ['', '1st', '2nd', '3rd', '4th', '5th'][n];
    const roman = ['', 'I', 'II', 'III', 'IV', 'V'][n];
    const word = ['', 'one', 'two', 'three', 'four', 'five'][n];
    const d = limb === 'hand' ? 'finger' : 'toe';
    const named: Record<string, string[]> = {
      hand1: ['thumb', 'pollex'],
      hand2: ['index finger', 'pointer finger'],
      hand5: ['little finger', 'pinky', 'pinkie', 'small finger'],
      foot1: ['big toe', 'great toe', 'hallux'],
      foot5: ['little toe', 'small toe', 'baby toe', 'pinky toe'],
    };
    return [`digit ${n}`, `digit ${roman}`, `digit ${word}`, `${ord} digit`, `${num} digit`, `D${n}`, `${d} ${n}`, `${ord} ${d}`, `${num} ${d}`, ...(named[`${limb}${n}`] ?? [])];
  };
  const cases: ['hand' | 'foot', number, string, string][] = [
    ['hand', 1, 'Distal phalanx of the thumb', 'distal phalanx of'],
    ['hand', 2, 'Extensor expansion of digit 2', 'extensor expansion of'],
    ['hand', 5, 'Proximal phalanx of digit 5', 'proximal phalanx of'],
    ['foot', 1, 'Distal phalanx of big toe', 'distal phalanx of'],
    ['foot', 5, 'Base of proximal phalanx of 5th toe', 'base of proximal phalanx of'],
  ];
  it.each(cases)('%s digit %i: %s', (limb, n, raw, stem) => {
    const accepted = acceptedVariantsFor('insertion', raw, limb);
    expect(forms(limb, n).filter((form) => !matchesSlot(`${stem} ${form}`, accepted))).toEqual([]);
    // The same name on the other limb is a different digit.
    const other = limb === 'hand' ? 'foot' : 'hand';
    expect(forms(other, n).filter((form) => /toe|finger|thumb|hallux|pollex|pink/.test(form) && matchesSlot(`${stem} ${form}`, accepted))).toEqual([]);
  });

  it('names the four lesser fingers every usual way', () => {
    const fdp = acceptedVariantsFor('insertion', 'Distal phalanges of digits 2–5', 'hand');
    for (const form of ['digits two to five', 'fingers 2 through 5', 'second to fifth digits', 'D2-D5', 'D2-5', 'medial 4 digits', 'the four fingers']) {
      expect(matchesSlot(`distal phalanges of ${form}`, fdp), form).toBe(true);
    }
    expect(matchesSlot('distal phalanges of lateral four digits', fdp)).toBe(false);
  });
});

describe('a head prefix', () => {
  it('is not the first accepted form, which the hints count and the answer shows (student report, 4 Nov 2026)', () => {
    const accepted = acceptedVariantsFor('origin', 'Short head: coracoid process');
    expect(accepted[0]).toBe('Coracoid process');
    expect(accepted).toContain('Short head: coracoid process');
    expect(revealedSlotAnswer(accepted)).toBe('Coracoid process (short head)');
    expect(revealedSlotAnswer(acceptedVariantsFor('origin', 'Medial epicondyle of humerus (humeral head)'))).toBe(
      'Medial epicondyle of humerus (humeral head)',
    );
    expect(revealedSlotAnswer(acceptedVariantsFor('insertion', 'Radial tuberosity'))).toBe('Radial tuberosity');
  });
});

describe('student reports, 11-12 Nov 2026', () => {
  it('takes a side of the proximal phalanx without "base of"', () => {
    const accepted = acceptedVariantsFor('insertion', 'Medial side of base of proximal phalanx of big toe', 'foot');
    expect(matchesSlot('Medial side of proximal phalanx of digit 1', accepted)).toBe(true);
    expect(matchesSlot('Lateral side of proximal phalanx of digit 1', accepted)).toBe(false);
    expect(matchesSlot('Medial side of proximal phalanx of digit 2', accepted)).toBe(false);
  });

  it('treats the lateral olecranon and the olecranon process as one place', () => {
    expect(conflictsWith('Lateral olecranon', 'Olecranon process of ulna')).toBe(true);
    expect(conflictsWith('Olecranon process of ulna', 'Lateral olecranon')).toBe(true);
  });
});

describe('a site only one bone has, without the bone (student report, 13 Nov 2026)', () => {
  it('takes "Supscapular fossa" for the subscapular fossa of the scapula', async () => {
    const { buildOinaQuestions } = await import('../questionGenerators/oina');
    const { buildIndexes } = await import('../indexes');
    const { createRng } = await import('../rng');
    const questions = buildOinaQuestions(ALL_STRUCTURES, ALL_STRUCTURES, buildIndexes(ALL_STRUCTURES), createRng(1), { forceFormat: 'typed' });
    const q = questions.find((x) => x.id === 'oina-subscapularis-origin-typed');
    if (!q || q.format !== 'typed') throw new Error('no typed subscapularis origin');
    expect(gradeTypedSlots(['Subscapular fossa'], q.slots).allCorrect).toBe(true);
    expect(gradeTypedSlots(['Supscapular fossa'], q.slots).allCorrect).toBe(true);
    expect(gradeTypedSlots(['Supraspinous fossa'], q.slots).allCorrect).toBe(false);
  });
});

describe('typed actions: abduction is never adduction (student report, 10 Dec 2026)', () => {
  it('marks "Toe abduction" wrong for plantar interossei', () => {
    expect(matchesSlot('Toe abduction', ['Toe adduction'])).toBe(false);
    expect(matchesSlot('Toe adduction', ['Toe abduction'])).toBe(false);
    expect(matchesSlot('Hip abduction', ['Hip adduction'])).toBe(false);
  });

  it('still forgives a typo in the right word', () => {
    expect(matchesSlot('Toe adducton', ['Toe adduction'])).toBe(true);
  });
});

describe('the little toe and little finger have their own actions (student report, 10 Dec 2026)', () => {
  it('abductor digiti minimi (foot) abducts and flexes the little toe', () => {
    const adm = ALL_STRUCTURES.find((s) => s.id === 'abductor-digiti-minimi-foot');
    expect(adm && isMuscle(adm) ? adm.actions : []).toEqual(['little-toe-abduction', 'little-toe-flexion']);
  });

  it('no digiti minimi muscle is left with a whole-toe or whole-finger action', () => {
    const minimi = ALL_STRUCTURES.filter((s) => s.id.includes('digiti-minimi') && isMuscle(s));
    expect(minimi.length).toBe(7);
    for (const m of minimi) {
      if (!isMuscle(m)) continue;
      for (const action of m.actions) expect(action).toMatch(/^little-(toe|finger)-/);
    }
  });

  it('a little-toe action and its toe action are never offered against each other', () => {
    expect(actionsConflict('little-toe-flexion', 'toe-flexion')).toBe(true);
    expect(actionsConflict('little-toe-flexion', 'big-toe-flexion')).toBe(false);
  });
});

describe('the iliotibial band by its short names (student report, 11 Dec 2026)', () => {
  const raw = "Iliotibial band (inserting into the lateral tibial condyle — Gerdy's tubercle)";
  it('accepts "IT band" and "ITB" for tensor fasciae latae', () => {
    const accepted = acceptedVariantsFor('insertion', raw);
    expect(matchesSlot('IT band', accepted)).toBe(true);
    expect(matchesSlot('ITB', accepted)).toBe(true);
    expect(matchesSlot('the IT band', accepted)).toBe(true);
  });
});

describe('side, surface and aspect after a position word (student report, 14 Dec 2026)', () => {
  it('accepts "lateral surface" for "Lateral side" on abductor digiti minimi (foot)', () => {
    const accepted = acceptedVariantsFor('insertion', 'Lateral side of base of proximal phalanx of 5th toe', 'foot');
    expect(matchesSlot('Lateral surface of base of proximal phalanx of digit 5', accepted)).toBe(true);
    expect(matchesSlot('lateral aspect of base of proximal phalanx of little toe', accepted)).toBe(true);
    expect(matchesSlot('Medial surface of base of proximal phalanx of digit 5', accepted)).toBe(false);
  });
});

describe('"and surrounding" joins two sites (student report, 18 Dec 2026)', () => {
  const accepted = acceptedVariantsFor('origin', 'Obturator membrane and surrounding hip bone');

  it('accepts the obturator membrane alone for obturator internus', () => {
    expect(matchesSlot('Obturator membrane', accepted)).toBe(true);
    expect(matchesSlot('obturator membrane and surrounding hip bone', accepted)).toBe(true);
  });

  it('still wants more than "hip bone"', () => {
    expect(matchesSlot('hip bone', accepted)).toBe(false);
  });
});
