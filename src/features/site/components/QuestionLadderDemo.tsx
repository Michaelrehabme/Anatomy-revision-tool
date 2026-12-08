import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LADDER_CONFIG } from '../../anatomy-revision/lib/ladder';
import { isAnswerMatch } from '../../anatomy-revision/lib/answerMatching';
import { hitTest, isOnTarget } from '../../anatomy-revision/lib/hotspot/pointInPolygon';
import { MUSCLE_HOTSPOT_SETS } from '../../anatomy-revision/data/seed/hotspots.muscles.index.generated';
import type { HotspotPolygon } from '../../anatomy-revision/types/image';
import type { Confidence } from '../../anatomy-revision/types/attempt';
import { daysLabel } from '../../anatomy-revision/components/shared/ratingPreview';
import { demoDays, type DemoSchedule } from '../lib/demoSchedule';

/**
 * "Every question type, and how it gets harder" — the home page's walk up the
 * difficulty ladder (lib/ladder.ts) with one muscle, December 2026.
 *
 * Rory asked (8 Dec 2026) for visitors to try every kind of question and see
 * the progression, and for it to stay in step with the app and its renders.
 * So nothing here is a screenshot:
 *
 *  - the pictures are the published plates the app serves, by path;
 *  - the locate step loads the app's own hotspot set for that plate, lazily,
 *    and judges the tap with the app's own hit test;
 *  - the typed steps mark with the app's own answer matcher;
 *  - the rule line reads its numbers from LADDER_CONFIG.
 *
 * The facts on the learn card and the plate angles are named here rather than
 * loaded, so the home page does not pull the content in with it.
 * questionLadderDemo.test.ts fails if a re-render or a content fix moves any
 * of them away from the app's own data.
 */

export const DEMO_MUSCLE = {
  id: 'deltoid',
  name: 'Deltoid',
  origin: 'Lateral 1/3 clavicle, acromion and spine of scapula',
  insertion: 'Deltoid tuberosity of humerus',
  nerve: 'Axillary nerve (C5, C6)',
  action: 'Abducts the shoulder; the anterior fibres also flex and internally rotate it, the posterior fibres extend and externally rotate it.',
  /** Its primary (card) frame, where it shows largest. */
  angle: 270,
} as const;

/** The OINA question: the nerve, against three other nerves of the upper limb. */
export const DEMO_NERVE_OPTIONS = ['Suprascapular nerve', 'Axillary nerve', 'Musculocutaneous nerve', 'Radial nerve'] as const;
export const DEMO_NERVE_ANSWER = 'Axillary nerve';

/** The bony landmark tap: ASIS, on the anterior plate the app's locate question uses. */
export const DEMO_LANDMARK = { id: 'asis', name: 'anterior superior iliac spine (ASIS)', view: 'anterior' } as const;
export const DEMO_LANDMARK_PLATE = `/anatomy/landmarks/${DEMO_LANDMARK.id}-${DEMO_LANDMARK.view}.webp`;
export const DEMO_LANDMARK_KEY = `landmark-${DEMO_LANDMARK.id}-${DEMO_LANDMARK.view}`;

const plate = (id: string, angle: number, kind: 'highlight' | 'context') =>
  `/anatomy/muscles/${id}-a${String(angle).padStart(3, '0')}-${kind}.webp`;

export const DEMO_HIGHLIGHT = plate(DEMO_MUSCLE.id, DEMO_MUSCLE.angle, 'highlight');
export const DEMO_CONTEXT = plate(DEMO_MUSCLE.id, DEMO_MUSCLE.angle, 'context');
export const DEMO_HOTSPOT_KEY = `muscle-${DEMO_MUSCLE.id}-a${String(DEMO_MUSCLE.angle).padStart(3, '0')}-context`;

/** The multiple choice rung: the card picture, and the name against three neighbours. */
export const DEMO_NAME_OPTIONS = ['Supraspinatus', 'Deltoid', 'Teres major', 'Infraspinatus'] as const;

type StepKey = 'learn' | 'recognise' | 'hinted' | 'bare' | 'locate' | 'landmark' | 'oina';

const STEPS: { key: StepKey; title: string; level: string; ladder: boolean; blurb: string }[] = [
  { key: 'learn', title: 'Learn it', level: 'Beginner', ladder: true, blurb: 'The first time you meet a structure, you are shown it: where it is, what it does, what supplies it.' },
  { key: 'recognise', title: 'Choose the name', level: 'Novice', ladder: true, blurb: 'Then it is shown in blue and you choose its name from four.' },
  { key: 'hinted', title: 'Name it, with a hint', level: 'Intermediate', ladder: true, blurb: 'Once you know it, you type its name, with the first letter and the length to help.' },
  { key: 'bare', title: 'Name it from memory', level: 'Advanced, then Master', ladder: true, blurb: 'No hints. Get it right again and again and it counts as mastered.' },
  { key: 'locate', title: 'Tap the muscle', level: 'Every level', ladder: false, blurb: 'Find it on a picture with everything else still in place, the way you would find it on a person.' },
  { key: 'landmark', title: 'Tap the landmark', level: 'Every level', ladder: false, blurb: 'Bony landmarks are asked the same way: tap the spot you would palpate.' },
  { key: 'oina', title: 'Origin, insertion, nerve, action', level: 'Every level', ladder: false, blurb: 'Every muscle’s origin, insertion, nerve supply and action, drilled one fact at a time.' },
];

const eyebrow = {
  font: '500 10px/1 var(--font-mono)',
  letterSpacing: '.14em',
  textTransform: 'uppercase' as const,
  color: 'var(--ink3)',
};

function Feedback({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div className="mt-3" role="status" style={{ font: '500 15px/1.45 var(--font-ui)', color: ok ? 'var(--accd)' : 'var(--acc2d)' }}>
      {children}
    </div>
  );
}

function PlateFrame({ src, children, onClick, label }: { src: string; children?: React.ReactNode; onClick?: (e: React.MouseEvent<HTMLDivElement>) => void; label?: string }) {
  return (
    <div
      className="relative"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      aria-label={label}
      style={{ background: 'var(--pg)', border: '1px solid var(--line)', cursor: onClick ? 'crosshair' : 'default', maxWidth: 420 }}
    >
      <img src={src} alt="" loading="lazy" style={{ width: '100%', display: 'block' }} />
      {children}
    </div>
  );
}

function LearnStep() {
  const rows: [string, string][] = [
    ['Origin', DEMO_MUSCLE.origin],
    ['Insertion', DEMO_MUSCLE.insertion],
    ['Nerve', DEMO_MUSCLE.nerve],
    ['Action', DEMO_MUSCLE.action],
  ];
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PlateFrame src={DEMO_HIGHLIGHT} />
      <div>
        <div style={eyebrow}>Learn card · shoulder</div>
        <div className="mt-2" style={{ font: '500 26px/1.15 var(--font-display)', color: 'var(--ink)' }}>
          {DEMO_MUSCLE.name}
        </div>
        <dl className="mt-4 grid gap-3" style={{ margin: '16px 0 0' }}>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt style={{ font: '600 12.5px/1.3 var(--font-ui)', color: 'var(--ink3)' }}>{k}</dt>
              <dd style={{ font: '400 15px/1.5 var(--font-ui)', color: 'var(--ink)', margin: 0 }}>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4" style={{ font: '400 12.5px/1.5 var(--font-ui)', color: 'var(--ink3)' }}>
          Every fact links to the textbook or paper it came from.
        </p>
        <DemoConfidence schedule={{ kind: 'naming', rung: 'flashcard' }} correct />
      </div>
    </div>
  );
}

const RATINGS: { value: Confidence; label: string }[] = [
  { value: 'hard', label: 'Hard' },
  { value: 'medium', label: 'Medium' },
  { value: 'easy', label: 'Easy' },
];

/**
 * The confidence buttons as the app shows them after an answer: each with the
 * real days that rating gives, from the app's own scheduler (lib/demoSchedule.ts).
 */
function DemoConfidence({ schedule, correct }: { schedule: DemoSchedule; correct: boolean }) {
  const [rated, setRated] = useState<Confidence | null>(null);
  const days = (c: Confidence) => demoDays(schedule, correct, c);
  return (
    <div className="mt-4">
      <div style={{ font: '500 13.5px/1.3 var(--font-ui)', color: 'var(--ink)' }}>How confident?</div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {RATINGS.map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => setRated(r.value)}
            aria-pressed={rated === r.value}
            style={{
              padding: '9px 6px',
              borderRadius: 3,
              background: rated === r.value ? 'var(--accs)' : 'var(--pg)',
              border: rated === r.value ? '2px solid var(--acc)' : '1.2px solid var(--line-strong)',
              cursor: 'pointer',
            }}
          >
            <span className="block" style={{ font: '500 14px/1.2 var(--font-ui)', color: 'var(--ink)' }}>{r.label}</span>
            <span className="block" style={{ font: '400 12px/1.3 var(--font-ui)', color: 'var(--ink3)' }}>{daysLabel(days(r.value))}</span>
          </button>
        ))}
      </div>
      <p className="mt-2" style={{ font: '400 13px/1.5 var(--font-ui)', color: 'var(--ink3)', margin: '8px 0 0' }}>
        {rated
          ? `In the app this question would now come back ${days(rated) <= 1 ? 'tomorrow' : `in ${daysLabel(days(rated))}`}.`
          : correct
            ? 'Your rating decides when it comes back. The days grow as your level rises.'
            : 'A wrong answer comes back tomorrow, whatever you rate it.'}
      </p>
    </div>
  );
}

function ChoiceStep({ eyebrowText, prompt, options, answer, wrongLine, rightLine, schedule }: {
  schedule: DemoSchedule;
  eyebrowText: string;
  prompt: string;
  options: readonly string[];
  answer: string;
  rightLine: string;
  wrongLine: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PlateFrame src={DEMO_HIGHLIGHT} />
      <div>
        <div style={eyebrow}>{eyebrowText}</div>
        <p className="mt-2" style={{ font: '500 18px/1.35 var(--font-display)', color: 'var(--ink)', margin: '8px 0 0' }}>
          {prompt}
        </p>
        <div className="mt-4 grid gap-2">
          {options.map((option) => {
            const isAnswer = option === answer;
            const isPicked = option === picked;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setPicked(option)}
                className="text-left"
                style={{
                  font: '400 15px/1.3 var(--font-ui)',
                  padding: '12px 14px',
                  borderRadius: 3,
                  background: 'var(--pg)',
                  color: 'var(--ink)',
                  border: !picked ? '1.2px solid var(--line-strong)' : isAnswer ? '2px solid var(--acc)' : isPicked ? '2px solid var(--acc2)' : '1.2px solid var(--line)',
                  opacity: picked && !isAnswer && !isPicked ? 0.55 : 1,
                  cursor: picked ? 'default' : 'pointer',
                }}
              >
                {option}
              </button>
            );
          })}
        </div>
        {picked && (
          <>
            <Feedback ok={picked === answer}>{picked === answer ? rightLine : wrongLine}</Feedback>
            <DemoConfidence key={picked} schedule={schedule} correct={picked === answer} />
            <button type="button" onClick={() => setPicked(null)} className="mt-2" style={{ font: '400 13px/1 var(--font-ui)', color: 'var(--ink3)' }}>
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function RecogniseStep() {
  return (
    <ChoiceStep
      schedule={{ kind: 'naming', rung: 'mcq' }}
      eyebrowText="Multiple choice"
      prompt="Which structure is shown?"
      options={DEMO_NAME_OPTIONS}
      answer={DEMO_MUSCLE.name}
      rightLine="Correct."
      wrongLine={`Not quite: it’s ${DEMO_MUSCLE.name}.`}
    />
  );
}

/** The hotspots for the demo muscle's plate, from whichever generated part holds it now. */
async function loadMuscleHotspots(): Promise<HotspotPolygon[] | null> {
  for (const load of Object.values(MUSCLE_HOTSPOT_SETS)) {
    const part = await load();
    if (part[DEMO_HOTSPOT_KEY]) return part[DEMO_HOTSPOT_KEY];
  }
  return null;
}

async function loadLandmarkHotspots(): Promise<HotspotPolygon[] | null> {
  const { LANDMARK_HOTSPOTS } = await import('../../anatomy-revision/data/seed/hotspots.landmarks.generated');
  return LANDMARK_HOTSPOTS[DEMO_LANDMARK_KEY] ?? null;
}

const titleCase = (id: string) => id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** The target's outline, drawn over the picture once the question is answered. */
function TargetOutline({ polygons }: { polygons: number[][][] }) {
  return (
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {polygons.map((ring, i) => (
        <polygon
          key={i}
          points={ring.map(([x, y]) => `${x},${y}`).join(' ')}
          fill="rgba(0,214,230,.5)"
          stroke="var(--acc)"
          strokeWidth={0.006}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function LocateStep({
  src,
  targetId,
  targetName,
  prompt,
  view,
  load,
}: {
  src: string;
  targetId: string;
  targetName: string;
  prompt: string;
  view: string;
  load: () => Promise<HotspotPolygon[] | null>;
}) {
  const [hotspots, setHotspots] = useState<HotspotPolygon[] | null>(null);
  const [tap, setTap] = useState<{ x: number; y: number; ok: boolean; named: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    load().then((h) => live && setHotspots(h));
    return () => {
      live = false;
    };
  }, [load]);
  const target = hotspots?.find((h) => h.structureId === targetId);

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hotspots || tap) return;
    const box = e.currentTarget.getBoundingClientRect();
    const point: [number, number] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    const ok = !!target && isOnTarget(point, target.polygons);
    const hit = ok ? null : hitTest(point, hotspots);
    setTap({ x: point[0], y: point[1], ok, named: hit && hit.structureId !== targetId ? titleCase(hit.structureId) : null });
  };

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PlateFrame src={src} onClick={onTap} label={prompt}>
        {tap && target && <TargetOutline polygons={target.polygons} />}
        {tap && (
          <span
            aria-hidden
            style={{
              position: 'absolute',
              left: `${tap.x * 100}%`,
              top: `${tap.y * 100}%`,
              width: 18,
              height: 18,
              marginLeft: -9,
              marginTop: -9,
              borderRadius: '50%',
              border: '3px solid var(--pg)',
              background: tap.ok ? 'var(--acc)' : 'var(--acc2)',
              boxShadow: '0 1px 4px rgba(0,0,0,.35)',
            }}
          />
        )}
      </PlateFrame>
      <div>
        <p style={{ font: '500 18px/1.35 var(--font-display)', color: 'var(--ink)', margin: 0 }}>{prompt}</p>
        <p className="mt-2" style={{ font: '400 14.5px/1.55 var(--font-ui)', color: 'var(--ink2)' }}>
          {hotspots === null ? 'Loading the picture…' : `${view} Tap anywhere on the picture.`}
        </p>
        {tap && (
          <>
            <Feedback ok={tap.ok}>
              {tap.ok
                ? `Correct. The ${targetName} is outlined.`
                : tap.named
                  ? `That’s ${tap.named}. The ${targetName} is outlined.`
                  : `Not quite. The ${targetName} is outlined.`}
            </Feedback>
            <DemoConfidence key={`${tap.x},${tap.y}`} schedule={{ kind: 'naming', rung: null }} correct={tap.ok} />
            <button type="button" onClick={() => setTap(null)} className="mt-2" style={{ font: '400 13px/1 var(--font-ui)', color: 'var(--ink3)' }}>
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function OinaStep() {
  return (
    <ChoiceStep
      schedule={{ kind: 'fact' }}
      eyebrowText="Nerve supply"
      prompt="Which nerve supplies deltoid?"
      options={DEMO_NERVE_OPTIONS}
      answer={DEMO_NERVE_ANSWER}
      rightLine={`Correct: ${DEMO_MUSCLE.nerve}.`}
      wrongLine={`Not quite: it’s the ${DEMO_MUSCLE.nerve}.`}
    />
  );
}

function TypedStep({ hinted }: { hinted: boolean }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const letters = DEMO_MUSCLE.name.replace(/\s/g, '').length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setResult(isAnswerMatch(value, [DEMO_MUSCLE.name]));
  };

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PlateFrame src={DEMO_HIGHLIGHT} />
      <form onSubmit={submit}>
        <p style={{ font: '500 18px/1.35 var(--font-display)', color: 'var(--ink)', margin: 0 }}>Name the muscle shown in blue.</p>
        {hinted && (
          <p className="mt-2" style={{ font: '400 14.5px/1.5 var(--font-ui)', color: 'var(--ink2)' }}>
            Hint: starts with <strong>{DEMO_MUSCLE.name[0]}</strong>, {letters} letters.
          </p>
        )}
        <div className="mt-3 flex gap-2">
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setResult(null);
            }}
            aria-label="Your answer"
            placeholder="Type the name"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="min-w-0 flex-1"
            style={{ font: '400 16px/1 var(--font-ui)', padding: '12px 12px', border: '1.2px solid var(--line-strong)', borderRadius: 3, background: 'var(--pg)', color: 'var(--ink)' }}
          />
          <button type="submit" style={{ font: '500 15px/1 var(--font-ui)', padding: '12px 16px', background: 'var(--acc-fill)', color: 'var(--onacc)', borderRadius: 3 }}>
            Check
          </button>
        </div>
        {result !== null && (
          <Feedback ok={result}>
            {result ? 'Correct. A slip of one letter would still count.' : `Not quite: it’s ${DEMO_MUSCLE.name}.`}
          </Feedback>
        )}
        {result !== null && (
          <DemoConfidence key={value} schedule={{ kind: 'naming', rung: hinted ? 'typed-hinted' : 'typed-bare' }} correct={result} />
        )}
      </form>
    </div>
  );
}

function StepTab({ s, number, active, done, onPick }: { s: (typeof STEPS)[number]; number: string; active: boolean; done: boolean; onPick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-current={active ? 'step' : undefined}
        className="h-full w-full text-left"
        style={{
          padding: '9px 7px 10px',
          borderTop: `3px solid ${done ? 'var(--acc)' : 'var(--line)'}`,
          background: active ? 'var(--sf)' : 'transparent',
          cursor: 'pointer',
        }}
      >
        <span style={{ ...eyebrow, display: 'block', fontSize: 9.5 }}>{number}</span>
        <span className="mt-1.5 block" style={{ font: `${active ? 600 : 500} 13px/1.25 var(--font-ui)`, color: active ? 'var(--ink)' : 'var(--ink2)' }}>
          {s.title}
        </span>
      </button>
    </li>
  );
}

const loadMuscle = () => loadMuscleHotspots();
const loadLandmark = () => loadLandmarkHotspots();

export function QuestionLadderDemo() {
  const [step, setStep] = useState<StepKey>('recognise');
  const current = STEPS.findIndex((s) => s.key === step);
  const meta = STEPS[current];
  const ladder = STEPS.filter((s) => s.ladder);
  const others = STEPS.filter((s) => !s.ladder);
  const ladderIndex = ladder.findIndex((s) => s.key === step);

  return (
    <div className="mt-8">
      <div className="grid gap-3 md:grid-cols-[minmax(0,4fr)_minmax(0,3fr)] md:gap-5">
        <div>
          <div style={{ ...eyebrow, marginBottom: 8 }}>How it gets harder</div>
          <ol className="grid grid-cols-4 gap-1" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-label="The difficulty ladder, easiest first">
            {ladder.map((s, i) => (
              <StepTab
                key={s.key}
                s={s}
                number={`Step ${i + 1}`}
                active={s.key === step}
                done={ladderIndex >= 0 && i <= ladderIndex}
                onPick={() => setStep(s.key)}
              />
            ))}
          </ol>
        </div>
        <div>
          <div style={{ ...eyebrow, marginBottom: 8 }}>Asked at every level</div>
          <ul className="grid grid-cols-3 gap-1" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-label="Other question types">
            {others.map((s) => (
              <StepTab key={s.key} s={s} number="Any level" active={s.key === step} done={s.key === step} onPick={() => setStep(s.key)} />
            ))}
          </ul>
        </div>
      </div>

      <div className="p-5 md:p-7" style={{ background: 'var(--sf)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span style={eyebrow}>{meta.title}</span>
          <span style={{ font: '500 11px/1 var(--font-mono)', color: 'var(--accd)' }}>Level: {meta.level}</span>
        </div>
        <p style={{ font: '400 15px/1.55 var(--font-ui)', color: 'var(--ink2)', maxWidth: 620, margin: '8px 0 20px' }}>{meta.blurb}</p>
        {step === 'learn' && <LearnStep />}
        {step === 'recognise' && <RecogniseStep />}
        {step === 'hinted' && <TypedStep key="hinted" hinted />}
        {step === 'bare' && <TypedStep key="bare" hinted={false} />}
        {step === 'locate' && (
          <LocateStep
            key="locate"
            src={DEMO_CONTEXT}
            targetId={DEMO_MUSCLE.id}
            targetName="deltoid"
            prompt="Tap the deltoid."
            view="The right shoulder, from the side."
            load={loadMuscle}
          />
        )}
        {step === 'landmark' && (
          <LocateStep
            key="landmark"
            src={DEMO_LANDMARK_PLATE}
            targetId={DEMO_LANDMARK.id}
            targetName={DEMO_LANDMARK.name}
            prompt="Tap the anterior superior iliac spine (ASIS)."
            view="The right side of the pelvis, from the front."
            load={loadLandmark}
          />
        )}
        {step === 'oina' && <OinaStep />}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
          <span style={{ font: '400 13.5px/1.5 var(--font-ui)', color: 'var(--ink3)', maxWidth: 560 }}>
            {meta.ladder
              ? `${LADDER_CONFIG.promotionStreak} right in a row and a structure moves up a step. ${LADDER_CONFIG.demotionStreak} wrong in a row and it moves back down.`
              : 'The app mixes these in with the steps on the left, so you know where things are as well as what they are called.'}
          </span>
          {current < STEPS.length - 1 ? (
            <button type="button" onClick={() => setStep(STEPS[current + 1].key)} style={{ font: '500 14px/1 var(--font-ui)', color: 'var(--accd)' }}>
              Next: {STEPS[current + 1].title} →
            </button>
          ) : (
            <Link to="/try" style={{ font: '500 14px/1 var(--font-ui)', color: 'var(--accd)' }}>
              Try ten real questions →
            </Link>
          )}
        </div>
      </div>
      <p className="mt-5" style={{ font: '400 14.5px/1.6 var(--font-ui)', color: 'var(--ink2)' }}>
        The app also asks <strong style={{ color: 'var(--ink)', fontWeight: 600 }}>choose all that apply</strong> questions, and covers bones,
        joints and ligaments as well as muscles.{' '}
        <Link to="/try" style={{ color: 'var(--accd)' }}>
          Try ten questions across the body
        </Link>
        , with no account.
      </p>
    </div>
  );
}
