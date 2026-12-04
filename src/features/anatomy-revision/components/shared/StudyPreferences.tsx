import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import type { UseEntitlement } from '../../hooks/useEntitlement';
import { useStudyProfile } from '../../hooks/useStudyProfile';
import { useClassChallenge } from '../../hooks/useClassChallenge';
import { useAuth } from '../../context/AuthProvider';
import { getLearnCardAttempts, getPreferredAreas, LEARN_CARD_ATTEMPT_LABELS, LEARN_CARD_ATTEMPT_OPTIONS, setLearnCardAttempts, setPreferredAreas } from '../../lib/preferences';
import {
  COURSE_LABELS,
  currentFocus,
  dailyGoalFor,
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  GOAL_FOR_MINUTES,
  sessionCountFor,
  MINUTES_OPTIONS,
  parseReminderTime,
  hasAnswers,
  PREFERRED_FORMAT_LABELS,
  STUDY_LENGTH_LABELS,
  STUDY_LEVEL_LABELS,
  weekStartOf,
  type Confidence,
  NEW_MIX_SHARE,
  NEW_PERCENT_MAX,
  NEW_PERCENT_MIN,
  reviewNewShare,
  type NewMix,
  type NewStructureStart,
  type StudyProfile,
  type WeeklyFocus,
} from '../../lib/studyProfile';
import { AREA_LABELS, type Area } from '../../types/region';
import { CATEGORIES, CATEGORY_LABELS, type Category } from '../../types/structure';
import { LockPill } from './AreaLock';
import { focusLabel } from './WeeklyFocusCard';
import { isNativeShell } from '../../../native/nativeShell';
import { REMINDER_HOUR } from '../../../native/reviewReminderPlan';

const StudyProfileForm = lazy(() => import('./StudyProfileForm'));

/** Null: decided from the questionnaire (lib/studyProfile.ts skipsFlashcard). */
const NEW_STRUCTURE_OPTIONS: { value: NewStructureStart | null; label: string }[] = [
  { value: null, label: 'From my answers' },
  { value: 'show', label: 'Show me first' },
  { value: 'ask', label: 'Ask me first' },
];

/** Start review's share of new structures (lib/studyProfile.ts NEW_MIX_SHARE). */
const NEW_MIX_OPTIONS: { value: Exclude<NewMix, 'custom'>; label: string }[] = [
  { value: 'fewer', label: 'Fewer' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'more', label: 'More' },
];

const label = {
  font: '500 10px/1 var(--font-mono)',
  letterSpacing: '.16em',
  textTransform: 'uppercase',
  color: 'var(--ink3)',
} as const;

function chipStyle(on: boolean, compact: boolean) {
  return {
    fontFamily: 'var(--font-display)',
    fontSize: compact ? 14.5 : 15,
    border: on ? '1.4px solid var(--acc)' : '1.2px solid var(--line)',
    background: on ? 'var(--accs)' : 'transparent',
    color: on ? 'var(--accd)' : 'var(--ink2)',
  };
}

function rated(map: Partial<Record<string, Confidence>>, labels: Record<string, string>, want: Confidence): string[] {
  return Object.entries(map).filter(([, c]) => c === want).map(([k]) => labels[k] ?? k);
}

/** The answers in a few plain lines, empty ones left out. */
function summaryLines(profile: StudyProfile): string[] {
  const lines: string[] = [];
  const background = [
    profile.studyLength && `Studying ${STUDY_LENGTH_LABELS[profile.studyLength].toLowerCase()}`,
    profile.level && STUDY_LEVEL_LABELS[profile.level],
    profile.course && COURSE_LABELS[profile.course],
  ].filter(Boolean);
  if (background.length) lines.push(background.join(' · '));
  const labels = { ...AREA_LABELS, ...CATEGORY_LABELS } as Record<string, string>;
  const all = { ...profile.areaConfidence, ...profile.typeConfidence } as Partial<Record<string, Confidence>>;
  const unsure = [...rated(all, labels, 'unsure'), ...rated(all, labels, 'new')];
  const sure = rated(all, labels, 'confident');
  if (unsure.length) lines.push(`Starting with: ${unsure.join(', ')}`);
  if (sure.length) lines.push(`Confident: ${sure.join(', ')}`);
  const time = [
    profile.minutesPerDay && `${profile.minutesPerDay} minutes a day`,
    profile.examDate && `exam ${new Date(`${profile.examDate}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`,
  ].filter(Boolean);
  if (time.length) lines.push(time.join(' · '));
  if (profile.preferredFormats.length) lines.push(`Likes: ${profile.preferredFormats.map((f) => PREFERRED_FORMAT_LABELS[f].toLowerCase()).join(', ')}`);
  return lines;
}

/**
 * Account's "Study preferences" (owner, 19 Oct 2026): the questionnaire's
 * answers and the way to change them, this week's focus, and how often a
 * fact's teaching card comes first — the settings that change what a session
 * asks, together in one place. Appearance keeps the ones that change how a
 * screen looks.
 */
/**
 * Which of these settings to show (owner, 17 Nov 2026: Account split into
 * pages). 'plan' is what the student is studying: the questionnaire and this
 * week's focus. 'learning' is how a session runs. 'reminder' is the app's
 * reminder time.
 */
export type StudyPreferencesPart = 'all' | 'plan' | 'learning' | 'reminder';

export function StudyPreferences({ access, compact = false, part = 'all' }: { access: UseEntitlement; compact?: boolean; part?: StudyPreferencesPart }) {
  const show = (p: Exclude<StudyPreferencesPart, 'all'>) => part === 'all' || part === p;
  const studyProfile = useStudyProfile();
  const { profile, update } = studyProfile;
  const { user } = useAuth();
  const challenge = useClassChallenge(user?.uid ?? null);
  const challengeHere = challenge && access.areas.includes(challenge.challenge.area) ? challenge.challenge : null;
  const [editing, setEditing] = useState(false);
  const [learnCards, setLearnCardsState] = useState(getLearnCardAttempts);
  // "Custom" is lit by a goal already set, or by being pressed before a number is typed.
  const [customOpen, setCustomOpen] = useState(false);
  const customGoal = customOpen || profile?.dailyGoal !== undefined;
  const [customMixOpen, setCustomMixOpen] = useState(false);
  const [studying, setStudying] = useState(() => getPreferredAreas().filter((a) => access.areas.includes(a)));
  const customMix = customMixOpen || profile?.newMix === 'custom';
  const now = new Date();
  const free = access.tier === 'free';
  const focus = currentFocus(profile, now, access.areas);

  if (editing) {
    return (
      <Suspense fallback={<p role="status" style={{ font: '400 15px/1.5 var(--font-ui)', color: 'var(--ink2)' }}>One moment…</p>}>
        <StudyProfileForm
          initial={profile}
          areas={getPreferredAreas().filter((a) => access.areas.includes(a))}
          onSave={(draft) => {
            update((current) => ({ ...draft, weeklyFocus: current.weeklyFocus }));
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          compact={compact}
        />
      </Suspense>
    );
  }

  const answered = hasAnswers(profile);
  const lines = answered ? summaryLines(profile) : [];
  const focusOptions: WeeklyFocus[] = free
    ? CATEGORIES.map((category: Category) => ({ category, weekStart: weekStartOf(now) }))
    : access.areas.map((area: Area) => ({ area, weekStart: weekStartOf(now) }));
  const isFocus = (o: WeeklyFocus) => !!focus && focus.area === o.area && focus.category === o.category;

  return (
    <div className="[&>:first-child]:!mt-0">
      {show('plan') && (
      <>
      {/* The areas Today's reviews take new structures from (owner, 29 Nov
          2026). Until then only sign-up and a Custom session's picker set
          them, out of sight, and a student whose areas were all met got no new
          questions without knowing why. Today shows them and links here. */}
      <div id="studying" style={label}>
        Areas you are studying
      </div>
      <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
        New structures in your reviews come from these. When you have met everything in them, the next area along is added.
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Areas you are studying">
        {access.areas.map((area) => {
          const on = studying.includes(area);
          return (
            <button
              key={area}
              type="button"
              aria-pressed={on}
              onClick={() => {
                const next = on ? studying.filter((a) => a !== area) : [...studying, area];
                setPreferredAreas(next);
                setStudying(getPreferredAreas().filter((a) => access.areas.includes(a)));
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[3px] px-3.5"
              style={chipStyle(on, compact)}
            >
              {AREA_LABELS[area]}
            </button>
          );
        })}
      </div>
      {studying.length === 0 && (
        <p className="mt-1.5" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
          None picked: new structures come from every area.
        </p>
      )}

      <div className="mt-7" style={label}>Where you are starting</div>
      {answered ? (
        <ul className="mt-2.5 flex flex-col gap-1" style={{ font: `400 ${compact ? 14 : 14.5}px/1.5 var(--font-ui)`, color: 'var(--ink2)' }}>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2.5" style={{ font: `400 ${compact ? 14 : 14.5}px/1.5 var(--font-ui)`, color: 'var(--ink2)' }}>
          Seven quick questions decide which new structures come first, how long your daily review is, and which formats it leans on.
        </p>
      )}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`mt-3.5 rounded-[3px] px-5 ${compact ? 'w-full' : ''}`}
        style={{ minHeight: 46, font: '500 15px/1 var(--font-ui)', background: 'transparent', color: 'var(--ink)', border: '1.3px solid var(--line)' }}
      >
        {answered ? 'Edit your answers' : 'Answer the questions'}
      </button>

      {(free || access.areas.length > 1) && (
        <>
          <div className="mt-7" style={label}>
            This week’s focus
          </div>
          {/* A class challenge decides the focus for its week; the chips come back the Monday after. */}
          {challengeHere ? (
            <p className="mt-2" style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink2)' }}>
              Set by your class this week: {AREA_LABELS[challengeHere.area]}, until Sunday. Your own choice comes back next week.
            </p>
          ) : (
          <>
          <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
            {focus
              ? `${focusLabel(focus, free ? access.areas[0] : undefined)} until Sunday. Its own session is on Today.`
              : 'None this week. Pick one here or on Today.'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="This week’s focus">
            {focusOptions.map((o) => {
              const on = isFocus(o);
              return (
                <button
                  key={o.area ?? o.category}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => update((current) => ({ ...current, weeklyFocus: on ? undefined : o }))}
                  className="inline-flex min-h-[40px] items-center rounded-full px-3.5"
                  style={chipStyle(on, compact)}
                >
                  {o.category ? CATEGORY_LABELS[o.category] : AREA_LABELS[o.area!]}
                </button>
              );
            })}
          </div>
          {free && (
            <p className="mt-3 flex flex-wrap items-center gap-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
              <LockPill compact /> A whole area each week comes with a subscription.{' '}
              <Link to="/pricing" style={{ color: 'var(--accd)' }}>
                See the plans
              </Link>
            </p>
          )}
          </>
          )}
        </>
      )}

      </>
      )}

      {show('learning') && (
      <>
      {/* The daily goal is the minutes answer under another name (owner, 19
          Oct 2026): one setting, read as "how much a day", that sizes both the
          review and the ring on Today. Setting it here counts as answering. */}
      <div className="mt-7" style={label}>
        Daily goal
      </div>
      <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
        Questions a day. It sets the length of your daily review and fills the ring on Today.
      </p>
      <div className="mt-2.5 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Daily goal">
        {MINUTES_OPTIONS.map((m) => {
          const goal = GOAL_FOR_MINUTES[m];
          const on = !customGoal && dailyGoalFor(profile) === goal && (answered || goal === 20);
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setCustomOpen(false);
                update((current) => ({ ...current, skipped: undefined, minutesPerDay: m, dailyGoal: undefined }));
              }}
              className="inline-flex min-h-[44px] flex-col items-center justify-center rounded-[3px] px-1"
              style={chipStyle(on, compact)}
            >
              {goal}
              <span style={{ font: '400 10.5px/1.2 var(--font-mono)', color: 'inherit', opacity: 0.8 }}>~{m} min</span>
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={customGoal}
          onClick={() => setCustomOpen(true)}
          className="inline-flex min-h-[44px] flex-col items-center justify-center rounded-[3px] px-1"
          style={chipStyle(customGoal, compact)}
        >
          {profile?.dailyGoal ?? 'Custom'}
          <span style={{ font: '400 10.5px/1.2 var(--font-mono)', color: 'inherit', opacity: 0.8 }}>{profile?.dailyGoal ? 'custom' : 'your own'}</span>
        </button>
      </div>
      {customGoal && (
        <label className="mt-3 flex flex-wrap items-center gap-2.5" style={{ fontSize: 13.5, color: 'var(--ink2)' }}>
          My goal is
          <input
            id="study-daily-goal"
            type="number"
            inputMode="numeric"
            min={DAILY_GOAL_MIN}
            max={DAILY_GOAL_MAX}
            defaultValue={profile?.dailyGoal ?? dailyGoalFor(profile)}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(n) && n >= DAILY_GOAL_MIN && n <= DAILY_GOAL_MAX) update((current) => ({ ...current, dailyGoal: n }));
            }}
            className="rounded-[3px] px-2.5"
            style={{ width: 84, minHeight: 42, border: '1.2px solid var(--line)', background: 'var(--sf)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontSize: 15 }}
          />
          questions a day. Your daily review stays {sessionCountFor(profile)} questions; do more sessions to reach it.
        </label>
      )}

      </>
      )}

      {/* Only where there is a notification to time: the installed app
          (native/nativeShell.ts). A browser has no reminder, and a setting
          that does nothing is worse than none. */}
      {show('reminder') && isNativeShell() && (
        <>
          <div className="mt-7" style={label}>
            Reminder
          </div>
          <label className="mt-2 flex items-center gap-3" style={{ fontSize: 13.5, color: 'var(--ink2)' }}>
            When your reviews are due, remind me at
            <input
              id="study-reminder-time"
              type="time"
              value={profile?.reminderTime ?? `${String(REMINDER_HOUR).padStart(2, '0')}:00`}
              onChange={(e) => {
                const value = e.target.value;
                if (parseReminderTime(value)) update((current) => ({ ...current, reminderTime: value }));
              }}
              className="rounded-[3px] px-2.5"
              style={{ minHeight: 42, border: '1.2px solid var(--line)', background: 'var(--sf)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontSize: 15 }}
            />
          </label>
        </>
      )}

      {show('learning') && (
      <>

      <div className="mt-7" style={label}>
        Teaching cards
      </div>
      <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
        How many times an origin, insertion, nerve or action is shown before you are asked it.
      </p>
      <div className="mt-2.5 flex gap-2" role="radiogroup" aria-label="Teaching cards before a fact">
        {LEARN_CARD_ATTEMPT_OPTIONS.map((n) => {
          const on = learnCards === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setLearnCardAttempts(n);
                setLearnCardsState(n);
              }}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[3px] px-2"
              style={chipStyle(on, compact)}
            >
              {LEARN_CARD_ATTEMPT_LABELS[n]}
            </button>
          );
        })}
      </div>

      {/* Learn first or test first (owner, 19 Oct 2026), here rather than a
          setting of its own: it is the same question as the row above —
          shown before asked — for a structure met for the first time. */}
      <div className="mt-7" style={label}>
        Meeting a new structure
      </div>
      <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
        A structure you have never met: see it first, or try it straight away on multiple choice.
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="New structures">
        {NEW_STRUCTURE_OPTIONS.map(({ value, label: text }) => {
          const on = (profile?.newStructures ?? null) === value;
          return (
            <button
              key={text}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => update((current) => ({ ...current, newStructures: value ?? undefined }))}
              className={`inline-flex min-h-[44px] items-center justify-center rounded-[3px] px-3 ${compact ? 'flex-1' : ''}`}
              style={chipStyle(on, compact)}
            >
              {text}
            </button>
          );
        })}
      </div>

      {/* How much of Start review is new (owner, 17 Nov 2026): getting
          through the volume, or bedding in what has been met. */}
      <div className="mt-7" style={label}>
        New structures in each review
      </div>
      <p className="mt-2" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
        Fewer to bed in what you have met, more to get through them all faster.
      </p>
      <div className="mt-2.5 grid grid-cols-4 gap-2" role="radiogroup" aria-label="New structures in each review">
        {NEW_MIX_OPTIONS.map(({ value, label: text }) => {
          const on = !customMix && (profile?.newMix ?? 'balanced') === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setCustomMixOpen(false);
                update((current) => ({ ...current, newMix: value, newPercent: undefined }));
              }}
              className="inline-flex min-h-[44px] flex-col items-center justify-center rounded-[3px] px-1"
              style={chipStyle(on, compact)}
            >
              {text}
              <span style={{ font: '400 10.5px/1.2 var(--font-mono)', color: 'inherit', opacity: 0.8 }}>{Math.round(NEW_MIX_SHARE[value] * 100)}% new</span>
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={customMix}
          onClick={() => setCustomMixOpen(true)}
          className="inline-flex min-h-[44px] flex-col items-center justify-center rounded-[3px] px-1"
          style={chipStyle(customMix, compact)}
        >
          {profile?.newMix === 'custom' && profile.newPercent !== undefined ? `${profile.newPercent}%` : 'Custom'}
          <span style={{ font: '400 10.5px/1.2 var(--font-mono)', color: 'inherit', opacity: 0.8 }}>
            {profile?.newMix === 'custom' && profile.newPercent !== undefined ? 'custom' : 'your own'}
          </span>
        </button>
      </div>
      {customMix && (
        <>
        <label className="mt-3 flex flex-wrap items-center gap-2.5" style={{ fontSize: 13.5, color: 'var(--ink2)' }}>
          <input
            id="study-new-percent"
            type="number"
            inputMode="numeric"
            min={NEW_PERCENT_MIN}
            max={NEW_PERCENT_MAX}
            step={5}
            defaultValue={Math.round(reviewNewShare(profile) * 100)}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(n) && n >= NEW_PERCENT_MIN && n <= NEW_PERCENT_MAX) {
                update((current) => ({ ...current, newMix: 'custom', newPercent: n }));
              }
            }}
            className="rounded-[3px] px-2.5"
            style={{ width: 84, minHeight: 42, border: '1.2px solid var(--line)', background: 'var(--sf)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', fontSize: 15 }}
          />
          % of each review is new structures
        </label>
        <p className="mt-1.5" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink3)' }}>
          From {NEW_PERCENT_MIN} to {NEW_PERCENT_MAX}. If not much is due, new structures fill the rest.
        </p>
        </>
      )}
      </>
      )}
    </div>
  );
}
