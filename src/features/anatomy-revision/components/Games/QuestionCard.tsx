import { useEffect, useState } from 'react';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import type { GameQuestion } from '../../games/pool';
import { HotspotImage } from '../LocateStructureSession/HotspotImage';
import { ChoiceAnswer, QuestionPicture, TypedAnswer, typedIsRight } from './play';

export interface CardAnswer {
  correct: boolean;
  selectedAnswer?: string;
  correctAnswer?: string;
}

/**
 * One game question of any kind, asked and marked the way a session marks it:
 * four choices, a typed answer with the app's spelling grace, or a tap on the
 * picture. `closed` ends it without an answer (time ran out); the right
 * answer is shown either way.
 */
export function QuestionCard({
  question,
  content,
  compact,
  closed,
  onAnswer,
}: {
  question: GameQuestion;
  content: Pick<AnatomyContent, 'imagesById' | 'structuresById'>;
  compact: boolean;
  closed: boolean;
  onAnswer: (answer: CardAnswer) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState<{ text: string; right: boolean } | null>(null);
  const [tapped, setTapped] = useState(false);
  useEffect(() => {
    setPicked(null);
    setTyped(null);
    setTapped(false);
  }, [question.id]);
  const answered = picked !== null || typed !== null || tapped;
  const done = answered || closed;
  const name = (id: string) => content.structuresById.get(id)?.name ?? id;

  const prompt =
    question.kind === 'tap' ? (
      <>
        Tap the <strong style={{ color: 'var(--accd)' }}>{name(question.source.targetStructureId)}</strong>
      </>
    ) : (
      question.prompt
    );

  return (
    <div className="flex flex-col gap-3">
      <h2 className="m-0" style={{ font: `500 ${compact ? 20 : 26}px/1.2 var(--font-display)` }}>
        {prompt}
      </h2>
      {question.kind !== 'tap' && question.promptLines && question.promptLines.length > 0 && (
        <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px]" style={{ color: 'var(--ink2)' }}>
          {question.promptLines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}

      {question.kind === 'tap' ? (
        <div className="mx-auto w-full" style={{ maxWidth: compact ? undefined : 'min(560px, calc(100dvh - 300px))', pointerEvents: closed && !tapped ? 'none' : undefined }}>
          {(() => {
            const image = content.imagesById.get(question.source.imageId);
            if (!image) return null;
            const frames = (question.source.frameImageIds ?? []).map((id) => content.imagesById.get(id)).filter((f): f is NonNullable<typeof f> => !!f);
            return (
              <HotspotImage
                key={question.id}
                image={image}
                frames={frames.length ? frames : undefined}
                targetStructureId={question.source.targetStructureId}
                toleranceMultiplier={question.source.toleranceMultiplier}
                examMode={!done}
                onAnswer={(r) => {
                  if (done) return;
                  setTapped(true);
                  onAnswer({
                    correct: r.correct,
                    selectedAnswer: r.structureId ? name(r.structureId) : 'Missed',
                    correctAnswer: name(question.source.targetStructureId),
                  });
                }}
              />
            );
          })()}
        </div>
      ) : (
        question.imageId && (
          <QuestionPicture content={content} imageId={question.imageId} structureId={question.structureId} questionId={question.id} revealName={done} maxHeight={compact ? undefined : 360} />
        )
      )}

      {question.kind === 'choice' && (
        <ChoiceAnswer
          choices={question.choices}
          correctIndex={question.correctIndex}
          picked={picked}
          reveal={done}
          compact={compact}
          onPick={(i) => {
            if (done) return;
            setPicked(i);
            onAnswer({ correct: i === question.correctIndex, selectedAnswer: question.choices[i], correctAnswer: question.choices[question.correctIndex] });
          }}
        />
      )}

      {question.kind === 'typed' && (
        <div className="flex flex-col gap-2">
          {question.hints === 'full' && !done && (
            <p className="m-0 text-[13.5px]" style={{ color: 'var(--ink3)' }}>
              Starts with <strong>{question.answer.charAt(0).toUpperCase()}</strong>, {question.answer.replace(/[^A-Za-z]/g, '').length} letters
            </p>
          )}
          <TypedAnswer
            resetKey={question.id}
            disabled={done}
            onSubmit={(text) => {
              if (done) return;
              const right = typedIsRight(question, text);
              setTyped({ text, right });
              onAnswer({ correct: right, selectedAnswer: text, correctAnswer: question.answer });
            }}
          />
          {done && (
            <p className="m-0 text-[15px]" style={{ color: 'var(--ink2)' }}>
              {typed?.right ? 'Right: ' : 'It’s '}
              <strong style={{ color: 'var(--ink)' }}>{question.answer}</strong>
              {typed && !typed.right ? ` (you typed “${typed.text}”)` : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
