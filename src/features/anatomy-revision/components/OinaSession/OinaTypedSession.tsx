import { useEffect, useState } from 'react';
import { SlotHints, factEyebrow } from '../shared/SlotHints';
import { FeedbackHeading } from '../shared/FeedbackHeading';
import type { OinaTypedQuestion } from '../../types/question';
import type { Confidence } from '../../types/attempt';
import { gradeTypedSlots } from '../../lib/oinaAnswer';
import { notePendingAnswer } from '../../../feedback/data/pendingAnswer';
import { ConfidenceButtons } from '../shared/ConfidenceButtons';
import { Button } from '../shared/Button';
import { ExamAnswerFooter } from '../shared/ExamAnswerFooter';
import type { OinaAnswerParams } from './OinaSelectSession';
import { DesktopQuestionLayout, GlanceFacts, StageWords } from '../shared/DesktopQuestionLayout';
import { revealedSlotAnswer } from '../../lib/oinaValues';
import { slotEnterHandler, slotEnterKeyHint } from '../shared/slotEnter';

interface OinaTypedSessionProps {
  question: OinaTypedQuestion;
  onAnswer: (params: OinaAnswerParams) => void;
  onNext: () => void;
  examMode?: boolean;
}

/**
 * OINA recall phase (CR-018): one box per authored value, so a muscle with
 * two heads gets two boxes and the count is never a surprise.
 *
 * Graded order-independently — a student who knows both heads of biceps
 * femoris should not be marked wrong for entering them the other way round.
 * The question as a whole is all-or-nothing, matching the select phase, but
 * the reveal is per box so the student can see which one they lost.
 */
export function OinaTypedSession({ question, onAnswer, onNext, examMode }: OinaTypedSessionProps) {
  const [inputs, setInputs] = useState<string[]>(() => question.slots.map(() => ''));
  const [checked, setChecked] = useState(false);
  const [rated, setRated] = useState(false);

  useEffect(() => {
    setInputs(question.slots.map(() => ''));
    setChecked(false);
    setRated(false);
  }, [question.id, question.slots]);

  const result = gradeTypedSlots(inputs, question.slots);
  const answerStrings = () => ({
    selectedAnswer: inputs.map((v) => v.trim()).filter(Boolean).join(', ') || '(no answer)',
    correctAnswer: question.slots.map((s) => revealedSlotAnswer(s.accepted)).join(', '),
  });

  const submit = (confidence?: Confidence) => {
    onAnswer({ structureId: question.structureId, correct: result.allCorrect, partialCredit: result.correctCount / question.slots.length, confidence, ...answerStrings() });
  };

  const handleCheck = () => {
    if (checked) return;
    setChecked(true);
    notePendingAnswer(question.id, answerStrings().selectedAnswer);
    if (examMode) submit();
  };

  const handleRate = (confidence: Confidence) => {
    setRated(true);
    submit(confidence);
  };

  const setInput = (index: number, value: string) => {
    if (checked) return;
    setInputs((prev) => prev.map((v, i) => (i === index ? value : v)));
  };

  return (
    <DesktopQuestionLayout stage={<StageWords label={<>{factEyebrow(question.promptKind)} · from memory</>} prompt={question.prompt} />}>

          <div className="flex flex-col gap-5">
            {question.slots.map((slot, index) => {
              const revealing = checked && !examMode;
              const slotCorrect = result.slotCorrect[index];
              const accent = !revealing ? 'var(--line)' : slotCorrect ? 'var(--acc)' : 'var(--acc2)';
              return (
                <div key={slot.label}>
                  <label
                    htmlFor={`${question.id}-slot-${index}`}
                    className="block"
                    style={{
                      font: '500 10px/1 var(--font-mono)',
                      letterSpacing: '.16em',
                      textTransform: 'uppercase',
                      color: 'var(--ink3)',
                    }}
                  >
                    {slot.label}
                  </label>
                  <input
                    id={`${question.id}-slot-${index}`}
                    value={inputs[index] ?? ''}
                    onChange={(e) => setInput(index, e.target.value)}
                    disabled={checked}
                    autoComplete="off"
                    autoFocus={index === 0}
                    enterKeyHint={slotEnterKeyHint(index, question.slots.length)}
                    onKeyDown={slotEnterHandler(question.id, index, question.slots.length, handleCheck)}
                    className="mt-2 w-full rounded-[3px] px-5 disabled:cursor-default"
                    style={{
                      minHeight: 58,
                      border: `1.4px solid ${accent}`,
                      background: 'var(--sf)',
                      color: 'var(--ink)',
                      font: '400 18px/1.4 var(--font-ui)',
                    }}
                  />
                  {!checked && question.hints === 'full' && <SlotHints accepted={slot.accepted} />}
                  {revealing && !slotCorrect && (
                    <p className="mt-2 text-base" style={{ color: 'var(--acc2d)' }}>
                      {revealedSlotAnswer(slot.accepted)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {!checked && (
            <div className="mt-6 flex">
              <Button onClick={handleCheck} className="min-h-[58px] w-full">
                {examMode ? 'Submit' : 'Check answer'}
              </Button>
            </div>
          )}

      {examMode && checked && <ExamAnswerFooter onNext={onNext} compact />}

      {!examMode && checked && (
        <div className="mt-6 rounded-[3px] px-6 py-5" style={{ background: result.allCorrect ? 'var(--accs)' : 'var(--acc2s)' }}>
          <div className="flex flex-col">
            <div className="flex-1">
              <div className="flex items-baseline gap-3.5">
                <FeedbackHeading
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 500,
                    fontSize: 28,
                    color: result.allCorrect ? 'var(--accd)' : 'var(--acc2d)',
                  }}
                >
                  {result.allCorrect ? 'Correct' : 'Not quite'}
                </FeedbackHeading>
                {!result.allCorrect && question.slots.length > 1 && (
                  <span style={{ font: '500 12.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                    {result.correctCount}/{question.slots.length} found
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
                <ConfidenceButtons onRate={handleRate} correct={result.allCorrect} partialCredit={result.correctCount / question.slots.length} />
              </div>
            )}
          </div>
        </div>
      )}
      {!examMode && checked && <GlanceFacts structureId={question.structureId} alreadySaid={question.explanation} />}
    </DesktopQuestionLayout>
  );
}
