import { useEffect, useState } from 'react';
import { moveFocusWithArrows } from '../shared/arrowFocus';
import { choiceRevealNote } from '../shared/choiceReveal';
import { factEyebrow } from '../shared/SlotHints';
import { FeedbackHeading } from '../shared/FeedbackHeading';
import type { OinaSelectQuestion } from '../../types/question';
import type { Confidence } from '../../types/attempt';
import { scoreMultiSelect } from '../../lib/multiSelectScoring';
import { ConfidenceButtons } from '../shared/ConfidenceButtons';
import { Button } from '../shared/Button';
import { DesktopQuestionLayout, GlanceFacts, StageWords } from '../shared/DesktopQuestionLayout';
import { ExamAnswerFooter } from '../shared/ExamAnswerFooter';
import { CHOICE_TEXT_CLASS, desktopChoiceLayout } from '../shared/desktopChoices';
import { useEnterKey } from '../shared/useEnterKey';

export interface OinaAnswerParams {
  structureId: string;
  correct: boolean;
  confidence?: Confidence;
  /** Share of a multi-part answer that was right — see lib/mastery.ts scheduleConfidence. */
  partialCredit?: number;
  selectedAnswer: string;
  correctAnswer: string;
}

interface OinaSelectSessionProps {
  question: OinaSelectQuestion;
  onAnswer: (params: OinaAnswerParams) => void;
  onNext: () => void;
  examMode?: boolean;
}

/**
 * OINA recognition phase (CR-018): select every value of one fact.
 *
 * Scored all-or-nothing, unlike MultiSelectSession's partial credit — the
 * skill being tested is knowing the complete set, so "2 of 3 origins" is not
 * two thirds of knowing where a muscle attaches. The correct count is shown
 * up front: 104 of 122 insertions have a single value, so without it the
 * all-or-nothing rule mostly punishes doubt about whether one was missed.
 */
export function OinaSelectSession({ question, onAnswer, onNext, examMode }: OinaSelectSessionProps) {
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState(false);
  const [rated, setRated] = useState(false);

  useEffect(() => {
    setSelectedIndices(new Set());
    setChecked(false);
    setRated(false);
  }, [question.id]);

  const toggleIndex = (index: number) => {
    if (checked) return;
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const selectedList = [...selectedIndices];
  const score = scoreMultiSelect(question.correctIndices, selectedList);
  const answerStrings = () => ({
    selectedAnswer: selectedList.map((i) => question.choices[i]).join(', ') || '(none selected)',
    correctAnswer: question.correctIndices.map((i) => question.choices[i]).join(', '),
  });

  const handleExamSubmit = () => {
    setChecked(true);
    onAnswer({ structureId: question.structureId, correct: score.isFullyCorrect, ...answerStrings() });
  };

  const handleRate = (confidence: Confidence) => {
    setRated(true);
    onAnswer({ structureId: question.structureId, correct: score.isFullyCorrect, partialCredit: score.score, confidence, ...answerStrings() });
  };

  const total = question.correctIndices.length;

  // Enter checks once something is picked (Space still ticks a choice), then goes to Next once rated.
  useEnterKey(() => {
    if (examMode) return false;
    if (!checked && selectedIndices.size > 0) {
      setChecked(true);
      return true;
    }
    if (checked && rated) {
      onNext();
      return true;
    }
    return false;
  });

  return (
    <DesktopQuestionLayout stage={<StageWords label={<>{factEyebrow(question.promptKind)} · {total === 1 ? '1 correct answer' : `${total} correct answers`}</>} prompt={question.prompt} />}>

          <div className={desktopChoiceLayout(question.choices, 'text-lg').group} role="group" aria-label="Answers — choose every one that applies" onKeyDown={moveFocusWithArrows}>
            {question.choices.map((choice, index) => {
              const isSelected = selectedIndices.has(index);
              const isCorrectChoice = question.correctIndices.includes(index);
              const revealing = checked && !examMode;
              let border = '1.2px solid var(--line)';
              let background = 'var(--sf)';
              let color = 'var(--ink)';
              if (revealing && isCorrectChoice && isSelected) {
                border = '1.4px solid var(--acc)';
                background = 'var(--accs)';
                color = 'var(--accd)';
              } else if (revealing && isCorrectChoice && !isSelected) {
                border = '1.4px dashed var(--acc)';
                background = 'transparent';
                color = 'var(--accd)';
              } else if (revealing && !isCorrectChoice && isSelected) {
                border = '1.4px solid var(--acc2)';
                background = 'var(--acc2s)';
                color = 'var(--acc2d)';
              } else if (isSelected) {
                border = '1.4px solid var(--acc)';
                background = 'var(--accs)';
                color = 'var(--accd)';
              }
              return (
                // Keyed by index as well as text: two choices can read the same
                // once head prefixes are stripped, and a bare text key would
                // collide and desync the reveal state.
                <button
                  key={`${choice}-${index}`}
                  type="button"
                  disabled={checked}
                  aria-pressed={isSelected}
                  onClick={() => toggleIndex(index)}
                  className={`flex ${desktopChoiceLayout(question.choices, 'text-lg').button} items-center gap-3.5 rounded-[3px] px-6 text-left disabled:cursor-default`}
                  style={{ border, background, color }}
                >
                  <span
                    className="flex h-[20px] w-[20px] flex-none items-center justify-center rounded-[3px]"
                    style={{
                      border: `1.4px solid ${isSelected ? 'currentColor' : 'var(--line)'}`,
                      background: isSelected ? 'currentColor' : 'transparent',
                    }}
                  >
                    {/* The tick is decoration: aria-pressed says it, and a glyph in the name would be read as "check mark". */}
                  {isSelected && <span aria-hidden="true" style={{ color: background === 'transparent' ? color : background, fontSize: 13 }}>✓</span>}
                  </span>
                  <span className={CHOICE_TEXT_CLASS}>
                    {choice}
                    {revealing && choiceRevealNote(isCorrectChoice, isSelected) && (
                    <span className="sr-only"> ({choiceRevealNote(isCorrectChoice, isSelected)})</span>
                  )}
                  </span>
                </button>
              );
            })}
          </div>

          {!checked && (
            <div className="mt-6 flex">
              <Button
                onClick={examMode ? handleExamSubmit : () => setChecked(true)}
                className="min-h-[58px] w-full"
              >
                {examMode ? 'Submit' : 'Check answer'}
              </Button>
            </div>
          )}

      {examMode && checked && <ExamAnswerFooter onNext={onNext} compact />}

      {!examMode && checked && (
        <div className="mt-6 rounded-[3px] px-6 py-5" style={{ background: score.isFullyCorrect ? 'var(--accs)' : 'var(--acc2s)' }}>
          <div className="flex flex-col">
            <div className="flex-1">
              <div className="flex items-baseline gap-3.5">
                <FeedbackHeading
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 500,
                    fontSize: 28,
                    color: score.isFullyCorrect ? 'var(--accd)' : 'var(--acc2d)',
                  }}
                >
                  {score.isFullyCorrect ? 'Correct' : 'Not quite'}
                </FeedbackHeading>
                {!score.isFullyCorrect && (
                  <span style={{ font: '500 12.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                    {score.correctCount}/{score.totalCorrect} found
                    {score.incorrectCount > 0 ? `, ${score.incorrectCount} wrong` : ''}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[16.5px] leading-relaxed" style={{ color: 'var(--ink)' }}>
                {question.explanation}
              </p>
              {rated && (
                <Button onClick={onNext} className="mt-4 min-h-[52px] w-full">
                  Next
                </Button>
              )}
            </div>
            {!rated && (
              <div className="mt-4">
                <ConfidenceButtons onRate={handleRate} correct={score.isFullyCorrect} partialCredit={score.score} />
              </div>
            )}
          </div>
        </div>
      )}
      {!examMode && checked && <GlanceFacts structureId={question.structureId} alreadySaid={question.explanation} />}
    </DesktopQuestionLayout>
  );
}
