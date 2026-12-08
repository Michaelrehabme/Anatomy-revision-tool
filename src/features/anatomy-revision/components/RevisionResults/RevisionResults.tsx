import type { RevisionSessionSummary } from '../../types/attempt';
import type { AnatomyStructure } from '../../types/structure';
import { isMuscle } from '../../types/structure';
import { REGION_LABELS } from '../../types/region';
import type { GamificationResult, LevelChange, RevisionSetupParams } from '../../hooks/useRevisionSession';
import { LevelChangesList } from '../shared/LevelChangesList';
import { AssignmentResultNote } from '../shared/AssignmentResultNote';
import { levelProgress } from '../../lib/levels';
import { Button } from '../shared/Button';
import { ResultsHeading } from '../shared/ResultsHeading';
import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { AchievementToastStack } from '../shared/AchievementToast';

interface RevisionResultsProps {
  summary: RevisionSessionSummary;
  structuresById: Map<string, AnatomyStructure>;
  streak: number;
  /** Null until useRevisionSession.finish()'s async XP/achievement computation resolves — renders in when ready. */
  gamification: GamificationResult | null;
  /** Structures whose mastery level moved this session (useRevisionSession.levelChanges). */
  levelChanges?: readonly LevelChange[];
  /** From session.setupParams?.mode — RevisionSessionSummary itself doesn't carry mode, so App.tsx passes it separately. */
  sessionMode?: 'practice' | 'adaptive' | 'assessment';
  /** From session.setupParams?.assignment — set when this session was an attempt at a class assignment. */
  assignment?: RevisionSetupParams['assignment'];
  onRetryIncorrect: () => void;
  onRestart: () => void;
  /** Shown for a Custom session: back to its setup screen, choices kept. */
  onNewCustomSession?: () => void;
  onOpenMuscle: (structureId: string) => void;
  onNavigate: (section: NavSection) => void;
}

function formatDuration(startedAt: string, finishedAt?: string): string {
  if (!finishedAt) return '';
  const seconds = Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins} min ${secs} s`;
}

export function RevisionResults({
  summary,
  structuresById,
  streak,
  gamification,
  levelChanges = [],
  sessionMode,
  assignment,
  onRetryIncorrect,
  onRestart,
  onNewCustomSession,
  onOpenMuscle,
  onNavigate,
}: RevisionResultsProps) {
  const isExam = sessionMode === 'assessment';
  const missedStructures = summary.missedStructureIds
    .map((id) => structuresById.get(id))
    .filter((s): s is AnatomyStructure => !!s);

  const regionEntries = Object.entries(summary.breakdownByRegion) as [string, { total: number; correct: number }][];
  const duration = formatDuration(summary.startedAt, summary.finishedAt);
  const perQuestion =
    summary.finishedAt && summary.totalQuestions > 0
      ? Math.round((Date.parse(summary.finishedAt) - Date.parse(summary.startedAt)) / 1000 / summary.totalQuestions)
      : null;
  const displayStreak = gamification?.streak ?? streak;
  const progress = gamification ? levelProgress(gamification.xpTotal) : null;

  return (
    <AppShell
      sidebar={
        <NavSidebar
          active="study"
          onNavigate={onNavigate}
          footer={
            <div className="flex flex-col gap-1">
              <div style={{ font: '500 11.5px/1 var(--font-mono)', color: 'var(--acc2d)' }}>
                {displayStreak}-day streak
                {gamification?.freezeConsumed && ' · freeze used'}
              </div>
              {gamification?.freezeEarned && (
                <div style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--accd)' }}>Streak freeze earned</div>
              )}
            </div>
          }
        />
      }
    >
      {gamification && <AchievementToastStack achievements={gamification.newAchievements} />}
      <div className="flex gap-[88px] px-16 pt-[72px] pb-12">
        <div className="w-[400px] flex-none">
          <ResultsHeading label={`${isExam ? 'Exam results' : 'Session complete'}. ${summary.correctCount} of ${summary.totalQuestions} correct.`}>
            {isExam ? 'Exam results' : 'Session complete'}
          </ResultsHeading>
          <div className="mt-5 flex items-baseline gap-3.5">
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: 130, lineHeight: 0.82, letterSpacing: '-.05em' }}>
              {summary.correctCount}
            </span>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: 38, color: 'var(--ink3)' }}>/ {summary.totalQuestions}</span>
          </div>

          {assignment && <AssignmentResultNote assignment={assignment} summary={summary} />}

          {levelChanges.length > 0 && (
            <div className="mt-7">
              <LevelChangesList changes={levelChanges} structuresById={structuresById} onOpen={onOpenMuscle} />
            </div>
          )}

          {gamification && progress && (
            <div className="mt-7 rounded-[4px] p-4" style={{ background: 'var(--accs)' }}>
              <div className="flex items-baseline justify-between">
                <span style={{ font: '600 20px/1 var(--font-display)', color: 'var(--accd)' }}>+{gamification.xpEarned} XP</span>
                {gamification.leveledUp && (
                  <span style={{ font: '600 12px/1 var(--font-mono)', color: 'var(--accd)' }}>LEVEL UP!</span>
                )}
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span style={{ font: '500 12px/1 var(--font-mono)', color: 'var(--ink2)' }}>Level {progress.level}</span>
                <span style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                  {progress.xpIntoLevel} / {progress.xpForNextLevel} XP
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
                <div className="h-full" style={{ width: `${progress.pct}%`, background: 'var(--acc)' }} />
              </div>
            </div>
          )}

          <div className="mt-10 flex flex-col gap-3">
            {/* Exam: no immediate retry — that undermines a one-shot assessment. Review the missed list below instead. */}
            {!isExam && missedStructures.length > 0 && (
              <Button onClick={onRetryIncorrect} className="min-h-[56px] w-full">
                Retry the {missedStructures.length} missed
              </Button>
            )}
            {onNewCustomSession && (
              <Button
                variant={!isExam && missedStructures.length > 0 ? 'secondary' : 'primary'}
                onClick={onNewCustomSession}
                className="min-h-[52px] w-full"
              >
                New custom session
              </Button>
            )}
            <Button variant="secondary" onClick={onRestart} className="min-h-[52px] w-full">
              Back to Today
            </Button>
          </div>

          {(duration || perQuestion !== null) && (
            <div className="mt-11" style={{ font: '400 13px/1.9 var(--font-mono)', color: 'var(--ink3)' }}>
              {duration}
              {duration && perQuestion !== null ? ' · ' : ''}
              {perQuestion !== null ? `${perQuestion}s per question` : ''}
            </div>
          )}
        </div>

        <div className="flex-1">
          {missedStructures.length > 0 && (
            <>
              <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
                Missed
              </div>
              <div className="mt-4.5 flex flex-col">
                {missedStructures.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onOpenMuscle(s.id)}
                    className="flex items-baseline gap-5 py-4.5 text-left hover:opacity-70"
                  >
                    <span className="w-[200px] flex-none" style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>
                      {s.name}
                    </span>
                    <span className="flex-1 text-[15px] leading-relaxed" style={{ color: 'var(--ink2)' }}>
                      {isMuscle(s) ? s.actionText : s.description}
                    </span>
                    <span style={{ font: '400 12px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                      {REGION_LABELS[s.region]}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {regionEntries.length > 0 && (
            <>
              <div
                className="mt-12"
                style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}
              >
                {isExam ? 'Scored report · by region' : 'By region this session'}
              </div>
              <div className="mt-5 flex max-w-[520px] flex-col gap-4.5">
                {regionEntries.map(([region, v]) => {
                  const pct = v.total > 0 ? (v.correct / v.total) * 100 : 0;
                  const good = v.correct === v.total;
                  return (
                    <div key={region}>
                      <div className="flex items-baseline gap-3">
                        <span className="flex-1" style={{ fontFamily: 'var(--font-display)', fontSize: 19 }}>
                          {REGION_LABELS[region as keyof typeof REGION_LABELS] ?? region}
                        </span>
                        <span style={{ font: '500 12.5px/1 var(--font-mono)', color: good ? 'var(--accd)' : 'var(--acc2d)' }}>
                          {v.correct} / {v.total}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5" style={{ background: 'var(--line)' }}>
                        <div className="h-full" style={{ width: `${pct}%`, background: good ? 'var(--acc)' : 'var(--acc2)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
