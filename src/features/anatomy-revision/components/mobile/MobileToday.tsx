import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { AnatomyRepository } from '../../data/repository';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import type { RevisionQuestion } from '../../types/question';
import { AREA_LABELS, REGION_LABELS, type Area } from '../../types/region';
import { STARTER_COUNT } from '../../lib/questionGenerators/starterSet';
import { buildDailySession, newMaterialAreas, type DailyStyle } from '../../lib/dailySession';
import type { WeeklyFocus } from '../../lib/studyProfile';
import { useStudyProfile } from '../../hooks/useStudyProfile';
import { useClassChallenge } from '../../hooks/useClassChallenge';
import { WeeklyFocusCard } from '../shared/WeeklyFocusCard';
import { DailyGoalRing } from '../shared/DailyGoalRing';
import { dailyGoalFor, reviewNewShare } from '../../lib/studyProfile';
import { getLearnCardAttempts, getPreferredAreas } from '../../lib/preferences';
import { DAILY_BUTTON_LINES, dailyShareLine, firstRunTitle, minutesFor, movedOnLine } from '../../lib/sessionCopy';
import { useTodayData } from '../../hooks/useTodayData';
import { dueStructureIds, reviewItemsInArea } from '../../lib/reviewQueue';
import type { RevisionSetupParams } from '../../hooks/useRevisionSession';
import type { UseEntitlement } from '../../hooks/useEntitlement';
import { MobileHomeSwitch } from './MobileHomeSwitch';
import { MobileShell } from './MobileShell';
import { ClassAssignments } from '../shared/ClassAssignments';
import { ReviewAreaSelect } from '../shared/ReviewAreaSelect';
import { PaymentIssue } from '../shared/PaymentIssue';
import { PicturesUpdateBanner } from '../../../pwa/offline/PicturesUpdateBanner';
import { Tour } from '../shared/Tour';
import { InstallCard } from '../../../pwa/InstallCard';
import { AdminShortcut } from '../shared/AdminShortcut';
import type { MobileTab } from './MobileTabBar';

interface MobileTodayProps {
  /** What this account may reach — see Today.tsx. */
  access: UseEntitlement;
  repository: AnatomyRepository | null;
  userId: string | null;
  content: AnatomyContent;
  onStart: (questions: RevisionQuestion[], params: RevisionSetupParams) => void;
  onCustomSession: () => void;
  onOpenMuscle: (structureId: string) => void;
  onNavigateTab: (tab: MobileTab) => void;
}

const buttonLine = { font: '400 13px/1.45 var(--font-ui)', color: 'var(--ink3)' } as const;

/** Screen 02 (mobile). Single decision on open: due count, one primary action. */
export function MobileToday({ access, repository, userId, content, onStart, onCustomSession, onOpenMuscle, onNavigateTab }: MobileTodayProps) {
  const { loading, streak, allMastery, weakest, reviewItems, spreadItems, dueCount: dueCountAll, facts, weekBuckets, weekMax, dayLabels, questionsToday } = useTodayData(repository, userId, content, access.areas);
  const now = new Date();
  // See Today.tsx: the guided starter until something has been attempted.
  const firstRun = !loading && allMastery.length === 0;
  // Narrowed to the entitled areas — see Today.tsx for why undefined is safe.
  const preferredAreas = getPreferredAreas().filter((a) => access.areas.includes(a));
  // One area picked for today's review — see Today.tsx.
  const [reviewArea, setReviewArea] = useState<Area | 'all'>('all');
  const only = reviewArea !== 'all' && access.areas.includes(reviewArea) ? reviewArea : null;
  const dueCount = only ? dueStructureIds(reviewItemsInArea(reviewItems, only, content.structuresById)).size : dueCountAll;
  const navigate = useNavigate();

  // The session behind each button, built the same way on desktop and mobile
  // (lib/dailySession.ts), leaned by the questionnaire's answers.
  const studyProfile = useStudyProfile();
  const challenge = useClassChallenge(userId);
  // Where the review's new structures come from once the student's own areas run low (owner, 29 Nov 2026).
  const theArea = (a: Area) => `the ${AREA_LABELS[a].toLowerCase()}`;
  const newFrom = !loading && !firstRun && !only && preferredAreas.length
    ? newMaterialAreas(content.structures, allMastery, facts, preferredAreas, access.areas, studyProfile.profile)
    : null;
  const movedOn = newFrom ? movedOnLine(preferredAreas.map(theArea), newFrom.finished.map(theArea), newFrom.movedOnTo.map(theArea)) : null;
  const handleStart = (style: DailyStyle = 'continue', focus?: WeeklyFocus, pickedArea: Area | null = only) => {
    const sessionAreas = pickedArea ? [pickedArea] : preferredAreas.length ? preferredAreas : undefined;
    const { questions, params } = buildDailySession({
      content,
      entitledAreas: access.areas,
      areas: sessionAreas,
      only: pickedArea,
      firstRun,
      reviewItems,
      spreadItems,
      mastery: allMastery,
      // generateSet is repository-free (CR-009), so fact mastery is fetched by useTodayData.
      facts,
      learnCardAttempts: getLearnCardAttempts(),
      profile: studyProfile.profile,
      focus,
      style,
    });
    onStart(questions, params);
  };

  // "Another N" at the end of a review (App.tsx) comes back here to build the
  // next one, once this screen has the answers just given.
  const location = useLocation();
  const startDaily = (location.state as { startDaily?: RevisionSetupParams['daily'] } | null)?.startDaily;
  const startedDaily = useRef(false);
  useEffect(() => {
    if (!startDaily || loading || startedDaily.current) return;
    startedDaily.current = true;
    navigate(location.pathname, { replace: true, state: null });
    const picked = startDaily.only && access.areas.includes(startDaily.only) ? startDaily.only : null;
    setReviewArea(picked ?? 'all');
    handleStart(startDaily.style, undefined, picked);
    // Once per return; handleStart reads the freshly loaded data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDaily, loading]);

  return (
    <MobileShell tabs={{ active: 'today', onNavigate: onNavigateTab }}>
      <div className="px-6.5 pt-4.5 pb-7.5">
        {/* A failed renewal — see Today.tsx. */}
        <PaymentIssue access={access} placement="today" className="mb-5" />
        <PicturesUpdateBanner access={access} className="mb-5" />
        <div className="mb-4 flex justify-end empty:hidden">
          <AdminShortcut variant="bar" />
        </div>
        <div className="mb-5">
          <MobileHomeSwitch active="revise" />
        </div>
        <div data-in className="flex items-center justify-between">
          <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
            {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          <div className="flex items-center gap-3.5">
            {!firstRun && !loading && <DailyGoalRing done={questionsToday} goal={dailyGoalFor(studyProfile.profile)} size={30} />}
            <div style={{ font: '500 11.5px/1 var(--font-mono)', color: 'var(--acc2d)' }}>{streak}-day streak</div>
          </div>
        </div>

        <h2
          data-in
          data-tour="today-headline"
          style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: firstRun ? 36 : 42, lineHeight: 1.02, letterSpacing: '-.022em', margin: '16px 0 0' }}
        >
          {firstRun ? (
            firstRunTitle(preferredAreas)
          ) : (
            <>
              {loading ? '…' : <span data-count className="inline-block tabular-nums">{dueCount}</span>} due
              <br />
              for review
            </>
          )}
        </h2>
        <p data-in className="mt-3 text-[15px] leading-snug" style={{ color: 'var(--ink2)' }}>
          {firstRun
            ? `${STARTER_COUNT} questions, about ${minutesFor(STARTER_COUNT)} minutes. Multiple choice and locate-on-the-image, nothing harder yet.`
            : dueCount > 0
              ? dailyShareLine(Math.round(reviewNewShare(studyProfile.profile) * 100))
              : `${only ? `Nothing due in the ${AREA_LABELS[only].toLowerCase()}` : 'All caught up'}. A review now brings your weaker questions forward, plus new material; anything you know well waits until it is due.`}
        </p>
        {/* What the reviews take new structures from, and where to change it (owner, 29 Nov 2026). */}
        {!firstRun && !loading && (
          <p data-in className="mt-2 text-[14px] leading-snug" style={{ color: 'var(--ink3)' }}>
            Studying: {preferredAreas.length ? preferredAreas.map((a) => AREA_LABELS[a]).join(', ') : 'every area'}
            {' · '}
            <button
              type="button"
              onClick={() => navigate('/account/plan')}
              className="border-0 bg-transparent p-0 underline"
              style={{ font: 'inherit', color: 'var(--accd)' }}
            >
              Change
            </button>
          </p>
        )}
        {movedOn && (
          <p data-in className="mt-2 text-[14px] leading-snug" style={{ color: 'var(--ink2)' }}>
            {movedOn}
          </p>
        )}


        {/* Which ones (owner, 27 Oct 2026): the Atlas, narrowed to what is due. */}
        {!firstRun && !loading && dueCount > 0 && (
          <button
            type="button"
            data-in
            onClick={() => navigate('/atlas', { state: { atlasSeen: 'due', atlasArea: only ?? undefined } })}
            className="mt-2 border-0 bg-transparent p-0 underline"
            style={{ font: '500 14px/1.4 var(--font-ui)', color: 'var(--accd)' }}
          >
            See which {dueCount === 1 ? 'structure is' : `${dueCount} structures are`} due
          </button>
        )}

        {!firstRun && access.areas.length > 1 && (
          <div data-in data-tour="today-area" className="mt-5.5">
            <ReviewAreaSelect areas={access.areas} value={only ?? 'all'} onChange={setReviewArea} />
          </div>
        )}
        <div data-tour="today-start">
          <button
            type="button"
            onClick={() => handleStart('continue')}
            data-in
            className={`${!firstRun && access.areas.length > 1 ? 'mt-2.5' : 'mt-5.5'} w-full rounded-[3px] border-0 transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100`}
            style={{ minHeight: 54, background: 'var(--acc-fill)', color: 'var(--onacc)', font: '500 17px/1 var(--font-ui)' }}
          >
            {firstRun ? 'Start your first session' : 'Keep going'}
          </button>
          {!firstRun && <p className="mt-1.5" style={buttonLine}>{DAILY_BUTTON_LINES.continue}</p>}
          {!firstRun && (
            <button
              type="button"
              onClick={() => handleStart('fresh')}
              data-in
              className="mt-2.5 w-full rounded-[3px] transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100"
              style={{ minHeight: 50, background: 'none', border: '1.3px solid var(--line)', color: 'var(--ink)', font: '500 15.5px/1 var(--font-ui)' }}
            >
              New set
            </button>
          )}
          {!firstRun && <p className="mt-1.5" style={buttonLine}>{DAILY_BUTTON_LINES.fresh}</p>}
          <button
            type="button"
            onClick={onCustomSession}
            data-in
            className="mt-2.5 w-full rounded-[3px] transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100"
            style={{ minHeight: 50, background: 'none', border: '1.3px solid var(--line)', color: 'var(--ink)', font: '500 15.5px/1 var(--font-ui)' }}
          >
            Custom session
          </button>
          {!firstRun && <p className="mt-1.5" style={buttonLine}>{DAILY_BUTTON_LINES.custom}</p>}
        </div>

        {/* After the first session, never before it: a focus means nothing until something has been met. */}
        {!firstRun && (
          <WeeklyFocusCard
            access={access}
            content={content}
            studyProfile={studyProfile}
            mastery={allMastery}
            facts={facts}
            reviewItems={reviewItems}
            loading={loading}
            onStartFocus={(focus) => handleStart('focus', focus)}
            challenge={challenge}
            compact
          />
        )}

        {/* After the first session, never before it: see pwa/InstallCard. */}
        {!firstRun && !loading && <InstallCard className="mt-5" />}

        <ClassAssignments access={access} repository={repository} userId={userId} content={content} onStart={onStart} compact />

        <div data-tour="today-weakest">
          <div
            data-in
            className="mt-9"
            style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
          >
            Weakest structures
          </div>
          <div className="mt-3 flex flex-col">
            {weakest.length === 0 && (
              <p className="py-3 text-sm" style={{ color: 'var(--ink3)' }}>
                {firstRun ? 'Fills in after your first session.' : 'No attempts recorded yet.'}
              </p>
            )}
            {weakest.slice(0, 3).map((m) => {
              const structure = content.indexById.get(m.structureId);
              const pct = Math.round((m.attemptsCorrect / m.attemptsTotal) * 100);
              return (
                <button
                  key={m.structureId}
                  type="button"
                  onClick={() => onOpenMuscle(m.structureId)}
                  data-row
                  className="flex items-baseline gap-3 border-0 bg-transparent py-3.5 text-left"
                >
                  <span className="flex-1" style={{ fontFamily: 'var(--font-display)', fontSize: 20, lineHeight: 1.2, color: 'var(--ink)' }}>
                    {structure?.name ?? m.structureId}
                  </span>
                  <span style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                    {structure ? REGION_LABELS[structure.region] : ''}
                  </span>
                  <span
                    data-count
                    className="tabular-nums"
                    style={{
                      font: '500 12.5px/1 var(--font-mono)',
                      color: pct < 60 ? 'var(--acc2d)' : 'var(--ink2)',
                      minWidth: 34,
                      textAlign: 'right',
                    }}
                  >
                    {`${pct}%`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {!firstRun && (
          <>
            <div
              data-in
              className="mt-7"
              style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
            >
              This week
            </div>
            {/* Bars are direct children of the fixed-height row: a percentage
                height only resolves against a definite parent, and the
                auto-height column each bar used to sit in collapsed it to
                nothing — which is why the week read as empty on a phone. */}
            <div className="mt-4 flex h-[78px] items-end gap-2.5">
              {weekBuckets.map((count, i) => (
                <div
                  key={i}
                  data-wbar
                  className="flex-1 rounded-sm"
                  style={{ height: `${Math.max(4, (count / weekMax) * 100)}%`, background: i === 6 ? 'var(--acc)' : count === 0 ? 'var(--line)' : 'var(--fig-line)' }}
                />
              ))}
            </div>
            <div className="mt-1.5 flex gap-2.5">
              {dayLabels.map((d, i) => (
                <div key={i} className="flex-1 text-center" style={{ font: '400 10px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                  {d}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <Tour tourKey="today" ready={!loading} />
    </MobileShell>
  );
}
