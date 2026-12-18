import { PillButton } from './gameUi';

export function NotEnough({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="m-0 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink2)' }}>
        There aren't enough questions for these choices. Add an area, or allow more kinds of structure, and try again.
      </p>
      <PillButton onClick={onBack}>Change settings</PillButton>
    </div>
  );
}
