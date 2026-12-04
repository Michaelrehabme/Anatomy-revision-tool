import { useMemo, useState } from 'react';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import { minutesFor } from '../../lib/sessionCopy';
import { factCardCount, unbuildableSessionReason } from '../../lib/setupCount';
import type { OinaPromptKind, QuestionType } from '../../types/question';
import { ASKED_FACT_KINDS } from '../../types/question';
import type { Category } from '../../types/structure';
import type { Area } from '../../types/region';
import { AREAS, AREA_LABELS } from '../../types/region';
import { areasInScope } from '../../lib/entitlement';
import { areasOf, isMuscle, MUSCLE_GROUP_LABELS } from '../../types/structure';
import { generateRevisionSet } from '../../lib/questionGenerators/generateSet';
import { QUESTION_FORMATS } from '../../lib/questionFormats';
import {
  LEARN_CARD_ATTEMPT_LABELS,
  LEARN_CARD_ATTEMPT_OPTIONS,
  getLearnCardAttempts,
  setLearnCardAttempts,
} from '../../lib/preferences';
import type { RevisionSetupParams } from '../../hooks/useRevisionSession';
import type { RevisionQuestion } from '../../types/question';
import type { AnatomyRepository } from '../../data/repository';
import { Button } from '../shared/Button';
import { Tour } from '../shared/Tour';
import type { UseEntitlement } from '../../hooks/useEntitlement';
import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { endOfLocalToday } from '../../lib/dueDay';
import { clearCustomSetup, getCustomSetup, lengthPickerState, saveCustomSetup } from '../../lib/customSetup';

const QUESTION_TYPE_OPTIONS = QUESTION_FORMATS;
const ALL_QUESTION_TYPES = QUESTION_FORMATS.map((o) => o.value);

const OINA_FACT_LABELS: Record<OinaPromptKind, string> = {
  origin: 'Origin',
  insertion: 'Insertion',
  nerve: 'Nerve supply',
  action: 'Action',
  'blood-supply': 'Blood supply',
  'blood-supply-assisting': 'Other arteries',
};

/**
 * Categories are multi-select, and an empty set means every one of them — the
 * same convention the area picker uses, so "narrow it or leave it alone" works
 * the same way on both screens. Bones AND landmarks together is the obvious
 * case the old single-select could not express: they are the same picture and
 * are revised in one sitting.
 */
const CATEGORY_OPTIONS: { value: Category; label: string; plural: string }[] = [
  { value: 'muscle', label: 'Muscles', plural: 'muscles' },
  { value: 'bone', label: 'Bones', plural: 'bones' },
  { value: 'landmark', label: 'Landmarks', plural: 'landmarks' },
  { value: 'joint', label: 'Joints', plural: 'joints' },
  { value: 'ligament', label: 'Ligaments', plural: 'ligaments' },
];
const ALL_CATEGORIES = CATEGORY_OPTIONS.map((o) => o.value);

const LENGTHS = [10, 20, 40];

interface RevisionSetupProps {
  /** What this account may reach — every session built here is clamped to it. */
  access: UseEntitlement;
  content: AnatomyContent;
  repository: AnatomyRepository | null;
  userId: string | null;
  areas: Set<Area>;
  onStart: (questions: RevisionQuestion[], params: RevisionSetupParams) => void;
  onBack: () => void;
  onNavigate: (section: NavSection) => void;
}

function chipStyle(selected: boolean) {
  return selected
    ? { border: '1.2px solid var(--acc)', background: 'var(--accs)', color: 'var(--accd)' }
    : { border: '1.2px solid var(--line)', background: 'transparent', color: 'var(--ink2)' };
}

const SESSION_TYPE_OPTIONS: { value: 'practice' | 'adaptive' | 'assessment'; label: string; blurb: string }[] = [
  { value: 'practice', label: 'Study', blurb: 'Immediate feedback, self-paced, no timer.' },
  { value: 'adaptive', label: 'Adaptive', blurb: 'Weighted toward what’s due and weak, still with feedback.' },
  { value: 'assessment', label: 'Exam', blurb: 'No feedback until the end. Scored report, optional timer.' },
];

const TIMER_OPTIONS = [0, 10, 20, 30];

export function RevisionSetup({ access, content, repository, userId, areas, onStart, onBack, onNavigate }: RevisionSetupProps) {
  // Opens on the last Custom session's choices (lib/customSetup.ts), read
  // once: the screen owns them from here until the next Begin.
  const [saved] = useState(() => getCustomSetup(userId));
  const [types, setTypes] = useState<QuestionType[]>(() => saved?.types ?? ['mcq']);
  // Empty means every category, as on the area picker.
  const [categories, setCategories] = useState<Category[]>(() => saved?.categories ?? []);
  const [mode, setMode] = useState<'practice' | 'assessment' | 'adaptive'>(() => saved?.mode ?? 'practice');
  const [count, setCount] = useState(() => saved?.count ?? 20);
  const [customLength, setCustomLength] = useState(() => (saved ? lengthPickerState(saved.count, LENGTHS).customLength : ''));
  const [customActive, setCustomActive] = useState(() => (saved ? lengthPickerState(saved.count, LENGTHS).customActive : false));
  // OINA sessions used to be length-less: every fact of every muscle in scope,
  // with the length picker replaced by a note saying so. That made OINA
  // un-mixable — pairing it with MCQs meant accepting however many hundred
  // cards the scope happened to hold — so the picker is back and the whole
  // sweep is one more option on it.
  const [allCards, setAllCards] = useState(() => saved?.allCards ?? false);
  const [useSrs, setUseSrs] = useState(() => saved?.useSrs ?? true);
  const [oinaFacts, setOinaFacts] = useState<OinaPromptKind[]>(() => saved?.oinaFacts ?? [...ASKED_FACT_KINDS]);
  const [groups, setGroups] = useState<string[]>(() => saved?.groups ?? []);
  // Sticky across sessions — how many repeats help is a property of the
  // student, not of one session (see lib/preferences.ts).
  const [learnCards, setLearnCards] = useState(getLearnCardAttempts);
  const [timerMinutes, setTimerMinutes] = useState(0);
  const [starting, setStarting] = useState(false);

  // "Reset choices" puts every option on this screen back to how a first
  // visit shows it and forgets the saved setup, so a reload does not bring
  // it back. The areas belong to the step before and stay as picked; how
  // many learn cards to show is a study preference, set in Account.
  const isDefaultSetup =
    types.length === 1 && types.includes('mcq') &&
    categories.length === 0 &&
    mode === 'practice' &&
    count === 20 &&
    !customActive &&
    !allCards &&
    useSrs &&
    oinaFacts.length === ASKED_FACT_KINDS.length &&
    groups.length === 0 &&
    timerMinutes === 0;
  const resetChoices = () => {
    setTypes(['mcq']);
    setCategories([]);
    setMode('practice');
    setCount(20);
    setCustomLength('');
    setCustomActive(false);
    setAllCards(false);
    setUseSrs(true);
    setOinaFacts([...ASKED_FACT_KINDS]);
    setGroups([]);
    setTimerMinutes(0);
    clearCustomSetup(userId);
  };

  const chooseLearnCards = (value: number) => {
    setLearnCards(value);
    setLearnCardAttempts(value);
  };

  const toggleType = (type: QuestionType) => {
    setTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };
  const allTypes = types.length === ALL_QUESTION_TYPES.length;
  const toggleCategory = (category: Category) => {
    setCategories((prev) => (prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]));
  };
  // The pool needs at least one format, so the all-formats chip turns
  // everything on and the click that would clear it is ignored rather than
  // leaving a session that cannot be built.
  const chooseAllTypes = () => setTypes(allTypes ? types : [...ALL_QUESTION_TYPES]);
  const categoriesSelected = categories.length ? categories : ALL_CATEGORIES;

  const oinaSelected = types.includes('oina');
  const toggleFact = (fact: OinaPromptKind) => {
    setOinaFacts((prev) => (prev.includes(fact) ? prev.filter((f) => f !== fact) : [...prev, fact]));
  };
  const toggleGroup = (group: string) => {
    setGroups((prev) => (prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]));
  };

  // Nothing picked means every area they can reach, which for a free account
  // is one — see areasInScope.
  const scope = areasInScope(areas, access.areas);
  const allAreasLabel = access.areas.length < AREAS.length ? access.areas.map((a) => AREA_LABELS[a]).join(', ') : 'All areas';

  // Only groups that actually have muscles in the chosen areas — offering an
  // empty one is the same dead end CR-017 removed from the area picker.
  const availableGroups = Object.keys(MUSCLE_GROUP_LABELS).filter((group) =>
    content.structures.some(
      (s) => isMuscle(s) && (s.groups ?? []).includes(group) && areasOf(s).some((a) => scope.has(a)),
    ),
  );

  const areasArray = [...areas];
  const inPool = (s: (typeof content.structures)[number]) => {
    return (
      areasOf(s).some((a) => scope.has(a)) &&
      (categories.length === 0 || categories.includes(s.category)) &&
      (groups.length === 0 || (s.groups ?? []).some((g) => groups.includes(g)))
    );
  };
  const poolSize = content.structures.filter(inPool).length;
  // An OINA session covers every fact of every muscle in scope rather than a
  // fixed number of questions — "do the hamstrings" is the unit a student
  // thinks in, and a 20-question cap would leave a group half-learned with no
  // indication of which half. Counted fact by fact (factCardCount), since not
  // every structure has every fact.
  const oinaCount = factCardCount(content.structures.filter(inPool), oinaFacts);
  const oinaMuscleCount = oinaCount.structures;
  const oinaQuestionCount = oinaCount.cards;
  // What this combination can actually build, as opposed to the pool size:
  // Locate over bones has dozens of structures in the pool and no questions,
  // because bones carry no hotspots. generateRevisionSet is pure and
  // repository-free (CR-009), so it is cheap enough to run on every change;
  // learn cards are off so the number is questions to answer.
  const available = useMemo(
    () =>
      generateRevisionSet(content.structures, content.images, {
        types,
        areas: [...areas],
        entitledAreas: access.areas,
        groups: groups.length ? groups : undefined,
        oinaPromptKinds: oinaSelected ? oinaFacts : undefined,
        learnCardAttempts: 0,
        categories: categories.length ? categories : undefined,
        mode: 'practice',
        seed: 1,
      }, content.sources).length,
    [content.structures, content.images, content.sources, types, areas, access.areas, groups, oinaSelected, oinaFacts, categories],
  );
  // Undefined caps nothing; generateRevisionSet then emits every eligible
  // question. Only reachable from the All chip, which only OINA sessions show.
  const sessionCount = allCards && oinaSelected ? undefined : count;
  const effectiveCount = sessionCount === undefined ? available : Math.min(count, available);
  const unbuildable = unbuildableSessionReason({ types, poolSize, available });
  const canStart = types.length > 0 && !content.loading && poolSize > 0 && available > 0 && (!oinaSelected || oinaFacts.length > 0);

  const handleStart = async () => {
    setStarting(true);
    let dueStructureIds: string[] | undefined;
    // Adaptive mode does its own due/weak/known weighting over the full pool — a due-only
    // pre-filter would fight it, so the SRS toggle only applies to practice/exam.
    if (useSrs && mode !== 'adaptive' && repository && userId) {
      const due = await repository.listDueMastery(userId, endOfLocalToday());
      const pool = new Set(content.structures.filter(inPool).map((s) => s.id));
      const dueInPool = due.map((m) => m.structureId).filter((id) => pool.has(id));
      if (dueInPool.length > 0) dueStructureIds = dueInPool;
    }

    // Adaptive mode blends by it; practice mode climbs the difficulty ladder
    // by it (lib/ladder.ts). An exam is uniform and reads nothing.
    const mastery = mode !== 'assessment' && repository && userId ? await repository.listMastery(userId) : undefined;
    // generateSet stays repository-free (CR-009), so fact mastery is fetched here and
    // passed in — it decides both the select/typed format per fact and whether a
    // question is preceded by its teaching flashcard.
    const factMastery = oinaSelected && repository && userId ? await repository.listFactMastery(userId) : undefined;

    const params: RevisionSetupParams = {
      types,
      areas: areasArray.length ? areasArray : undefined,
      groups: groups.length ? groups : undefined,
      oinaPromptKinds: oinaSelected ? oinaFacts : undefined,
      learnCardAttempts: oinaSelected ? learnCards : undefined,
      categories: categories.length ? categories : undefined,
      mode,
      timerMinutes: mode === 'assessment' && timerMinutes > 0 ? timerMinutes : undefined,
      custom: true,
    };
    saveCustomSetup(userId, { areas: areasArray, types, categories, mode, count, allCards, useSrs, oinaFacts, groups, timerMinutes });
    const questions = generateRevisionSet(content.structures, content.images, {
      types,
      areas: areasArray,
      entitledAreas: access.areas,
      groups: params.groups,
      oinaPromptKinds: params.oinaPromptKinds,
      learnCardAttempts: params.learnCardAttempts,
      categories: params.categories,
      mode,
      // Undefined caps nothing: practice mode then emits every eligible question,
      // which is what an OINA session is for (CR-018).
      count: sessionCount,
      // Prioritised, not restricted — see the toggle's own copy. A hard due-only
      // filter refills its own queue, since answering a due structure reschedules it.
      priorityStructureIds: dueStructureIds,
      mastery,
      factMastery,
    }, content.sources);
    onStart(questions, params);
  };

  const areaSummary = areasArray.length ? areasArray.map((a) => AREA_LABELS[a]).join(', ') : allAreasLabel;

  return (
    <AppShell
      sidebar={
        <NavSidebar
          active="study"
          onNavigate={onNavigate}
          footer={
            <div style={{ font: '400 11.5px/1.6 var(--font-mono)', color: 'var(--ink3)' }}>
              Step 2 of 2
              <br />
              Session
            </div>
          }
        />
      }
    >
      <div className="flex flex-col px-16 pt-16 pb-14">
        <div className="mb-3 flex items-center justify-between">
          <button type="button" onClick={onBack} className="text-left text-[15px]" style={{ color: 'var(--ink3)' }}>
            &larr; Areas
          </button>
          {!isDefaultSetup && (
            <button
              type="button"
              onClick={resetChoices}
              className="border-0 bg-transparent p-0 underline underline-offset-4"
              style={{ fontSize: 15, color: 'var(--ink3)' }}
            >
              Reset choices
            </button>
          )}
        </div>
        <h2
          style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: 52, lineHeight: 1.02, letterSpacing: '-.026em', margin: '0 0 10px' }}
        >
          Session
        </h2>
        <p className="text-base" style={{ color: 'var(--ink2)' }}>
          {areaSummary} · {poolSize}{' '}
          {categories.length === 1
            ? CATEGORY_OPTIONS.find((o) => o.value === categories[0])!.plural
            : 'structures'}{' '}
          in the pool
        </p>

        <div className="mt-14 flex gap-[88px]">
          <div className="flex flex-1 flex-col">
            <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
              Question formats
            </div>
            <div data-tour="setup-formats" className="mt-4 flex flex-wrap gap-2.5">
              {/* The all-chip leads, as "All categories" does below. It is not a
                  format, so it is named for what it does to the row rather than
                  echoing the "Select all" format sitting four along. */}
              <button
                type="button"
                onClick={chooseAllTypes}
                aria-pressed={allTypes}
                className="inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-full px-5"
                style={{ fontFamily: 'var(--font-display)', fontSize: 17, ...chipStyle(allTypes) }}
              >
                All formats
              </button>
              {QUESTION_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleType(opt.value)}
                  aria-pressed={types.includes(opt.value)}
                  className="inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-full px-5"
                  style={{ fontFamily: 'var(--font-display)', fontSize: 17, ...chipStyle(types.includes(opt.value)) }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-3.5 max-w-[44ch] text-sm" style={{ color: 'var(--ink3)' }}>
              Mixed formats interleave within one session.
            </p>

            {oinaSelected && (
              <>
                <div
                  className="mt-12"
                  style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
                >
                  OINA facts
                </div>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {ASKED_FACT_KINDS.map((fact) => (
                    <button
                      key={fact}
                      type="button"
                      onClick={() => toggleFact(fact)}
                      aria-pressed={oinaFacts.includes(fact)}
                      className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full px-4 text-sm"
                      style={chipStyle(oinaFacts.includes(fact))}
                    >
                      {OINA_FACT_LABELS[fact]}
                    </button>
                  ))}
                </div>
                <p className="mt-3.5 max-w-[44ch] text-sm" style={{ color: 'var(--ink3)' }}>
                  Multiple choice to begin with; each fact switches to typed recall once
                  you have it consistently right.
                </p>

                <div
                  className="mt-12"
                  style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
                >
                  Show the answer first
                </div>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {LEARN_CARD_ATTEMPT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => chooseLearnCards(n)}
                      aria-pressed={learnCards === n}
                      className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full px-4 text-sm"
                      style={chipStyle(learnCards === n)}
                    >
                      {LEARN_CARD_ATTEMPT_LABELS[n]}
                    </button>
                  ))}
                </div>
                <p className="mt-3.5 max-w-[44ch] text-sm" style={{ color: 'var(--ink3)' }}>
                  {learnCards === 0
                    ? 'Straight to the question, every time.'
                    : `A flashcard comes first for your first ${learnCards === 1 ? 'attempt' : `${learnCards} attempts`} at each fact, and again whenever you get one wrong. Learn cards are never scored.`}
                </p>

                <div
                  className="mt-12"
                  style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
                >
                  Muscle group <span style={{ textTransform: 'none', letterSpacing: 0 }}>· optional</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {availableGroups.map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => toggleGroup(group)}
                      aria-pressed={groups.includes(group)}
                      className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full px-4 text-sm"
                      style={chipStyle(groups.includes(group))}
                    >
                      {MUSCLE_GROUP_LABELS[group]}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div
              className="mt-12"
              style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
            >
              Category
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {/* Clearing the set is what "all" means, so this chip empties it
                  rather than ticking all five — otherwise a student who then
                  unticked one would be filtering without having chosen to. */}
              <button
                type="button"
                onClick={() => setCategories([])}
                aria-pressed={categories.length === 0}
                className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full px-4 text-sm"
                style={chipStyle(categories.length === 0)}
              >
                All categories
              </button>
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleCategory(opt.value)}
                  aria-pressed={categories.includes(opt.value)}
                  className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full px-4 text-sm"
                  style={chipStyle(categories.includes(opt.value))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-3.5 max-w-[44ch] text-sm" style={{ color: 'var(--ink3)' }}>
              {categories.length === 0
                ? 'Every category is in play until you narrow it.'
                : `${categoriesSelected.length} of ${ALL_CATEGORIES.length} categories.`}
            </p>

          </div>

          <div className="w-[380px] flex-none">
            <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
              Length
            </div>
            <div data-tour="setup-length" className="mt-4 flex gap-2.5">
              {LENGTHS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setCount(n);
                    setCustomActive(false);
                    setAllCards(false);
                  }}
                  aria-pressed={!allCards && !customActive && count === n}
                  className="inline-flex min-h-[56px] flex-1 items-center justify-center whitespace-nowrap rounded-[3px]"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 20,
                    border: !allCards && !customActive && count === n ? '1.4px solid var(--acc)' : '1.2px solid var(--line)',
                    background: !allCards && !customActive && count === n ? 'var(--accs)' : 'transparent',
                    color: !allCards && !customActive && count === n ? 'var(--accd)' : 'var(--ink2)',
                  }}
                >
                  {n}
                </button>
              ))}
              <input
                type="number"
                min={1}
                inputMode="numeric"
                placeholder="Custom"
                value={customLength}
                onFocus={() => {
                  setCustomActive(true);
                  setAllCards(false);
                }}
                onChange={(e) => {
                  const raw = e.target.value;
                  setCustomLength(raw);
                  setCustomActive(true);
                  setAllCards(false);
                  const n = parseInt(raw, 10);
                  if (!Number.isNaN(n) && n > 0) setCount(n);
                }}
                aria-label="Custom session length"
                className="inline-flex min-h-[56px] w-0 flex-1 items-center justify-center whitespace-nowrap rounded-[3px] text-center"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 20,
                  border: !allCards && customActive ? '1.4px solid var(--acc)' : '1.2px solid var(--line)',
                  background: !allCards && customActive ? 'var(--accs)' : 'transparent',
                  color: !allCards && customActive ? 'var(--accd)' : 'var(--ink2)',
                }}
              />
            </div>

            {oinaSelected && (
              <>
                <button
                  type="button"
                  onClick={() => setAllCards(true)}
                  aria-pressed={allCards}
                  className="mt-2.5 inline-flex min-h-[56px] w-full items-center justify-center whitespace-nowrap rounded-[3px] px-4"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 20,
                    border: allCards ? '1.4px solid var(--acc)' : '1.2px solid var(--line)',
                    background: allCards ? 'var(--accs)' : 'transparent',
                    color: allCards ? 'var(--accd)' : 'var(--ink2)',
                  }}
                >
                  All {oinaQuestionCount} cards
                </button>
                <p className="mt-3.5 text-sm leading-snug" style={{ color: 'var(--ink3)' }}>
                  Every fact picked, across {oinaMuscleCount}{' '}
structure{oinaMuscleCount === 1 ? '' : 's'}. A shorter session draws at random from those,
                  so it mixes with the other formats instead of swamping them.
                  {groups.length === 0 && ' Narrow the pool with a muscle group below.'}
                </p>
              </>
            )}

            <label data-tour="setup-srs" className="mt-12 flex cursor-pointer items-start gap-4">
              <span
                className="relative h-[31px] w-[52px] flex-none rounded-full transition-colors"
                style={{ background: useSrs ? 'var(--acc)' : 'var(--line)' }}
              >
                <span
                  className="absolute top-[3px] h-[25px] w-[25px] rounded-full transition-all"
                  style={{ left: useSrs ? 24 : 3, background: 'var(--sf)', boxShadow: 'var(--shadow-knob)' }}
                />
              </span>
              <span className="flex-1">
                <span className="block" style={{ fontFamily: 'var(--font-display)', fontSize: 19, lineHeight: 1.25 }}>
                  Spaced repetition
                </span>
                <span className="mt-1 block text-sm" style={{ color: 'var(--ink3)' }}>
                  Prioritise what&rsquo;s due over random picks.
                </span>
              </span>
              <input type="checkbox" checked={useSrs} onChange={(e) => setUseSrs(e.target.checked)} className="sr-only" />
            </label>

            <div
              className="mt-10"
              style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
            >
              Session type
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {SESSION_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMode(opt.value)}
                  aria-pressed={mode === opt.value}
                  className="flex flex-col items-start rounded-[3px] px-4 py-3 text-left"
                  style={{
                    border: mode === opt.value ? '1.4px solid var(--acc)' : '1.2px solid var(--line)',
                    background: mode === opt.value ? 'var(--accs)' : 'transparent',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: mode === opt.value ? 'var(--accd)' : 'var(--ink)' }}>
                    {opt.label}
                  </span>
                  <span className="mt-0.5 text-sm" style={{ color: 'var(--ink3)' }}>
                    {opt.blurb}
                  </span>
                </button>
              ))}
            </div>

            {mode === 'assessment' && (
              <div className="mt-4">
                <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
                  Timer
                </div>
                <div className="mt-3 flex gap-2">
                  {TIMER_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTimerMinutes(n)}
                      aria-pressed={timerMinutes === n}
                      className="flex-1 rounded-[3px] py-2.5 text-sm"
                      style={{
                        border: timerMinutes === n ? '1.4px solid var(--acc)' : '1.2px solid var(--line)',
                        background: timerMinutes === n ? 'var(--accs)' : 'transparent',
                        color: timerMinutes === n ? 'var(--accd)' : 'var(--ink2)',
                      }}
                    >
                      {n === 0 ? 'No timer' : `${n} min`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button
              onClick={handleStart}
              disabled={!canStart || starting}
              className="mt-10 min-h-[58px] w-full"
              data-tour="setup-begin"
            >
              {content.loading ? 'Loading content…' : starting ? 'Starting…' : 'Begin session'}
            </Button>
            {unbuildable ? (
              <p className="mt-3.5 text-sm leading-snug" style={{ color: 'var(--acc2d)' }}>
                {unbuildable}
              </p>
            ) : (
              <p className="mt-3.5 text-center" style={{ font: '400 12.5px/1.6 var(--font-mono)', color: 'var(--ink3)' }}>
                {effectiveCount} questions · about {minutesFor(effectiveCount)} minutes
                {sessionCount !== undefined && available < count && ' · all this selection can build'}
              </p>
            )}
          </div>
        </div>
      </div>
      <Tour tourKey="setup" ready={!content.loading} />
    </AppShell>
  );
}
