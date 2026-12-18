import { useState, type ReactNode } from 'react';
import { GAMES, type GameId } from '../../lib/games/catalog';
import { BOT_COUNT_OPTIONS, BOT_LEVELS, GAME_CATEGORIES, GAME_RULES, defaultSettings, ruleValue, type GameSettings } from '../../lib/games/rules';
import { AREA_LABELS, type Area } from '../../types/region';
import { CATEGORY_LABELS, type Category, type Difficulty } from '../../types/structure';
import { GameIcon } from './GameIcon';
import { Card, PillButton, eyebrow, mono } from './gameUi';

/**
 * Before a game: the how-to (open until the player has seen it), what to
 * revise (Custom session's choices), the game's own rules and the bots.
 */
function Chip({ on, onClick, children, disabled = false }: { on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className="min-h-[36px] rounded-full px-3 disabled:opacity-45"
      style={{
        font: `${on ? 600 : 500} 13.5px/1 var(--font-ui)`,
        background: on ? 'var(--accs)' : 'transparent',
        color: on ? 'var(--accd)' : 'var(--ink2)',
        border: `1px solid ${on ? 'var(--acc)' : 'var(--line)'}`,
      }}
    >
      {children}
    </button>
  );
}

function Stepper({ label, value, onPrev, onNext, canPrev, canNext }: { label: string; value: string; onPrev: () => void; onNext: () => void; canPrev: boolean; canNext: boolean }) {
  const btn = (text: string, onClick: () => void, enabled: boolean, aria: string) => (
    <button
      type="button"
      aria-label={aria}
      disabled={!enabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-35"
      style={{ border: '1px solid var(--line)', background: 'transparent', color: 'var(--ink)', font: '500 18px/1 var(--font-ui)' }}
    >
      {text}
    </button>
  );
  return (
    <div className="flex items-center justify-between gap-3 py-2" style={{ borderTop: '1px solid var(--line)' }}>
      <span className="text-[14.5px]" style={{ color: 'var(--ink)' }}>
        {label}
      </span>
      <span className="flex items-center gap-2">
        {btn('−', onPrev, canPrev, `Less ${label.toLowerCase()}`)}
        <span className="min-w-[96px] text-center" style={{ ...mono(13.5, 600), color: 'var(--accd)' }} aria-live="polite">
          {value}
        </span>
        {btn('+', onNext, canNext, `More ${label.toLowerCase()}`)}
      </span>
    </div>
  );
}

const LEVELS: { value: Difficulty | undefined; label: string }[] = [
  { value: undefined, label: 'Any' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export function GameSetup({
  id,
  settings,
  onChange,
  entitledAreas,
  showHowTo,
  onToggleHowTo,
  onStart,
  onBack,
  compact,
}: {
  id: GameId;
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
  entitledAreas: Area[];
  showHowTo: boolean;
  onToggleHowTo: () => void;
  onStart: () => void;
  onBack: () => void;
  compact: boolean;
}) {
  const game = GAMES[id];
  const [reset, setReset] = useState(0);
  const f = settings.filters;
  const set = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch });
  const toggleArea = (a: Area) => set({ filters: { ...f, areas: f.areas.includes(a) ? f.areas.filter((x) => x !== a) : [...f.areas, a] } });
  const toggleCat = (c: Category) => set({ filters: { ...f, categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] } });
  const cats = GAME_CATEGORIES[id];
  const botOpts = BOT_COUNT_OPTIONS[id];
  const botIdx = Math.max(0, botOpts.indexOf(settings.bots));

  return (
    <div className="flex flex-col gap-4" key={reset}>
      <button type="button" onClick={onBack} className="self-start border-0 bg-transparent p-0" style={{ fontSize: 14.5, color: 'var(--ink3)' }}>
        &larr; Games
      </button>
      <div className="flex items-center gap-4">
        <GameIcon id={id} size={compact ? 56 : 68} />
        <div>
          <h1 className="m-0" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 28 : 40, lineHeight: 1.05 }}>
            {game.title}
          </h1>
          <p className="m-0 mt-1 text-[14.5px]" style={{ color: 'var(--ink2)' }}>
            {game.tagline}
          </p>
        </div>
      </div>

      <Card>
        <button type="button" onClick={onToggleHowTo} aria-expanded={showHowTo} className="flex w-full items-center justify-between border-0 bg-transparent p-0 text-left">
          <span style={{ font: '600 15px/1.2 var(--font-ui)', color: 'var(--ink)' }}>How to play</span>
          <span style={{ ...mono(12), color: 'var(--accd)' }}>{showHowTo ? 'Hide' : 'Show'}</span>
        </button>
        {showHowTo && (
          <ol className="m-0 mt-3 flex flex-col gap-2 pl-5">
            {game.howTo.map((line) => (
              <li key={line} className="text-[14.5px] leading-snug" style={{ color: 'var(--ink2)' }}>
                {line}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card>
        <div style={eyebrow}>What to revise</div>
        <div className="mt-3 text-[13px]" style={{ color: 'var(--ink3)' }}>
          Areas {f.areas.length === 0 && '(none picked = all yours)'}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {entitledAreas.map((a) => (
            <Chip key={a} on={f.areas.includes(a)} onClick={() => toggleArea(a)}>
              {AREA_LABELS[a]}
            </Chip>
          ))}
        </div>
        {cats.length > 1 && (
          <>
            <div className="mt-4 text-[13px]" style={{ color: 'var(--ink3)' }}>
              Structures {f.categories.length === 0 && '(none picked = all)'}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {cats.map((c) => (
                <Chip key={c} on={f.categories.includes(c)} onClick={() => toggleCat(c)}>
                  {CATEGORY_LABELS[c]}
                </Chip>
              ))}
            </div>
          </>
        )}
        <div className="mt-4 text-[13px]" style={{ color: 'var(--ink3)' }}>
          Level{id === 'lives' ? ' (Any steps up from easy to hard)' : ''}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <Chip key={l.label} on={f.difficulty === l.value} onClick={() => set({ filters: { ...f, difficulty: l.value } })}>
              {l.label}
            </Chip>
          ))}
        </div>
      </Card>

      <Card>
        <div className="mb-2" style={eyebrow}>
          {game.title} rules
        </div>
        {GAME_RULES[id].map((r) => {
          const v = ruleValue(settings, id, r.key);
          const i = r.options.findIndex((o) => o.value === v);
          const go = (d: number) => set({ rules: { ...settings.rules, [r.key]: r.options[i + d].value } });
          return <Stepper key={r.key} label={r.label} value={r.options[i].label} onPrev={() => go(-1)} onNext={() => go(1)} canPrev={i > 0} canNext={i < r.options.length - 1} />;
        })}
        <Stepper
          label={id === 'patella' ? 'Players' : 'Bots'}
          value={id === 'patella' ? `${settings.bots + 1} (you + ${settings.bots} bot${settings.bots === 1 ? '' : 's'})` : settings.bots === 0 ? 'None, just you' : String(settings.bots)}
          onPrev={() => set({ bots: botOpts[botIdx - 1] })}
          onNext={() => set({ bots: botOpts[botIdx + 1] })}
          canPrev={botIdx > 0}
          canNext={botIdx < botOpts.length - 1}
        />
        {settings.bots > 0 && (
          <div className="pt-2" style={{ borderTop: '1px solid var(--line)' }}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[14.5px]" style={{ color: 'var(--ink)' }}>
                Bot level
              </span>
              <span className="text-[12.5px]" style={{ color: 'var(--ink3)' }}>
                {BOT_LEVELS.find((b) => b.value === settings.botLevel)?.detail}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BOT_LEVELS.map((b) => (
                <Chip key={b.value} on={settings.botLevel === b.value} onClick={() => set({ botLevel: b.value })}>
                  {b.label}
                </Chip>
              ))}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            onChange(defaultSettings(id));
            setReset((n) => n + 1);
          }}
          className="mt-3 border-0 bg-transparent p-0 underline"
          style={{ ...mono(12.5), color: 'var(--ink3)' }}
        >
          Reset to the usual settings
        </button>
      </Card>

      <PillButton primary onClick={onStart} className="w-full">
        Start game
      </PillButton>
      <p className="m-0 text-center text-[12.5px]" style={{ color: 'var(--ink3)' }}>
        Your choices are saved for next time.
      </p>
    </div>
  );
}
