import { useEffect, useState } from 'react';
import { promptKindLabel } from '../../lib/questionFormats';
import { moveFocusWithArrows } from '../shared/arrowFocus';
import type { MCQQuestion } from '../../types/question';
import type { AnatomyImageAsset } from '../../types/image';
import type { Confidence } from '../../types/attempt';
import { questionLocationLabel } from '../../types/region';
import { PromptHighlightOverlay } from '../shared/PromptHighlightOverlay';
import { ImageViewer } from '../shared/ImageViewer';
import { rotationFramesFor } from '../../lib/rotationFrames';
import { promptHighlightFrames } from '../../lib/promptHighlight';
import { ConfidenceButtons } from '../shared/ConfidenceButtons';
import { BottomSheet } from '../shared/BottomSheet';
import { ExamAnswerFooter } from '../shared/ExamAnswerFooter';

interface MobileMCQSessionProps {
  question: MCQQuestion;
  imagesById: Map<string, AnatomyImageAsset>;
  onAnswer: (params: {
    structureId: string;
    correct: boolean;
    confidence?: Confidence;
    selectedAnswer: string;
    correctAnswer: string;
  }) => void;
  onNext: () => void;
  onFullCard: () => void;
  /** No color reveal, no explanation, no self-rating — answer submits and advances silently. See CR-009. */
  examMode?: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export function MobileMCQSession({ question, imagesById, onAnswer, onNext, onFullCard, examMode }: MobileMCQSessionProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [rated, setRated] = useState(false);

  useEffect(() => {
    setSelectedIndex(null);
    setChecked(false);
    setRated(false);
  }, [question.id]);

  const promptImage = question.promptImageId ? imagesById.get(question.promptImageId) : undefined;
  // Every angle of the same picture, so the student can turn it. A plate
  // that is not part of a rotation set gives back nothing and the viewer
  // simply shows no turn controls.
  const promptFrames = rotationFramesFor(promptImage, imagesById.values());
  const isCorrect = selectedIndex === question.correctIndex;

  const handleSelect = (index: number) => {
    if (checked) return;
    setSelectedIndex(index);
    setChecked(true);
    if (examMode) {
      onAnswer({
        structureId: question.structureId,
        correct: index === question.correctIndex,
        selectedAnswer: question.choices[index],
        correctAnswer: question.choices[question.correctIndex],
      });
    }
  };
  const handleRate = (confidence: Confidence) => {
    if (selectedIndex === null) return;
    setRated(true);
    onAnswer({
      structureId: question.structureId,
      correct: isCorrect,
      confidence,
      selectedAnswer: question.choices[selectedIndex],
      correctAnswer: question.choices[question.correctIndex],
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-6.5 pb-5">
        <div className="mt-4.5 flex items-baseline gap-2.5">
          <span style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--accd)' }}>
            {promptKindLabel(question.promptKind) ?? question.promptKind}
          </span>
          <span style={{ font: '400 10px/1 var(--font-mono)', letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
            {questionLocationLabel(question)}
          </span>
        </div>
        <h2
          className="mt-3"
          style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: question.prompt.length > 62 ? 26 : 30, lineHeight: 1.14, letterSpacing: '-.012em' }}
        >
          {question.prompt}
        </h2>
        {question.promptLines?.length ? (
          <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5" style={{ font: '400 17px/1.4 var(--font-ui)', color: 'var(--ink)' }}>
            {question.promptLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}

        {promptImage && (
          <ImageViewer
              className="mt-4"
              image={promptImage}
              frames={promptHighlightFrames(promptFrames, question.structureId)}
              resetKey={question.id}
              overlay={(current) => <PromptHighlightOverlay image={current} structureId={question.structureId} />}
              subjectId={question.structureId}
              conceal={checked && !examMode ? undefined : 'name'}
            />
        )}

        <div
          className="mt-6 flex flex-col gap-2.5"
          role="group"
          aria-label="Answers"
          onKeyDown={moveFocusWithArrows}
          data-fx={checked && !examMode && !isCorrect ? 'shake' : undefined}
        >
          {question.choices.map((choice, index) => {
            const isSelected = index === selectedIndex;
            const isAnswerCorrect = index === question.correctIndex;
            const revealing = checked && !examMode;
            let border = '1.4px solid var(--line)';
            let background = 'transparent';
            let color = 'var(--ink)';
            if (revealing && isAnswerCorrect) {
              border = '1.4px solid var(--acc)';
              background = 'var(--accs)';
            } else if (revealing && isSelected && !isAnswerCorrect) {
              border = '1.4px solid var(--acc2)';
              background = 'var(--acc2s)';
            } else if (checked) {
              color = 'var(--ink3)';
            }
            return (
              <button
                key={choice}
                type="button"
                disabled={checked}
                aria-pressed={isSelected}
                onClick={() => handleSelect(index)}
                data-fx={revealing && isAnswerCorrect && isCorrect ? 'pulse' : undefined}
                className="flex min-h-[60px] items-center gap-3.5 rounded-[3px] px-4.5 text-left text-[16.5px] leading-tight transition-colors duration-200 disabled:cursor-default"
                style={{ border, background, color }}
              >
                <span className="w-3.5 flex-none" style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>
                  {LETTERS[index]}
                </span>
                <span className="flex-1">{choice}</span>
              </button>
            );
          })}
        </div>
      </div>

      {checked && examMode && <ExamAnswerFooter onNext={onNext} compact />}

      {checked && !examMode && (
        <BottomSheet
          correct={isCorrect}
          title={isCorrect ? 'Correct' : 'Not quite'}
          body={
            <>
              <strong className="font-semibold">{question.choices[question.correctIndex].replace(/\.$/, '')}.</strong> {question.explanation}
            </>
          }
          onFullCard={onFullCard}
        >
          {rated ? (
            <button
              type="button"
              onClick={onNext}
              className="mt-4.5 w-full rounded-[3px] border-0"
              style={{ minHeight: 52, background: 'var(--acc-fill)', color: 'var(--onacc)', font: '500 16.5px/1 var(--font-ui)' }}
            >
              Next
            </button>
          ) : (
            <div className="mt-4.5">
              <ConfidenceButtons onRate={handleRate} label="How did that feel?" correct={isCorrect} />
            </div>
          )}
        </BottomSheet>
      )}
    </div>
  );
}
