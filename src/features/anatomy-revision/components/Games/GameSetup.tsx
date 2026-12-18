import { useMemo, useState, type ReactNode } from 'react';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import { GAME_KIND_LABELS, type GameInfo, type GameKind } from '../../games/catalog';
import { BOT_CHOICES, BOT_CHOICE_LABELS, BOT_PROFILE, type BotChoice } from '../../games/bots';
import { ruleValue, type GameChoices } from '../../games/settings';
import { AREAS, AREA_LABELS, type Area } from '../../types/region';
import { CATEGORY_LABELS, type Category } from '../../types/structure';
import { Chip } from './play';
import { GameIcon } from './GameIcon';
import { GAME_MODULES } from './registry';

function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0" style={{ font: '600 12px/1 var(--font-mono)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
      {hint && <p className="m-0 text-[13.5px] leading-snug" style={{ color: 'var(--ink3)' }}>{hint}</p>}
    </fieldset>
  );
}

const toggle = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/**
 * A game's setup (concepts doc, "Choosing what to revise" and "Games hub"):
 * the Custom-session choices that apply to it, its own rules, and its bots.
 * "Save as my default" keeps them for next time on this device.
 */
export function GameSetup({
  game,
  initial,
  content,
  entitledAreas,
  compact,
  onStart,
  onHowTo,
}: {
  game: GameInfo;
  initial: GameChoices;
  content: AnatomyContent;
  entitledAreas: readonly Area[];
  compact: boolean;
  onStart: (choices: GameChoices, saveAsDefault: boolean) => void;
  onHowTo: () => void;
}) {
  const [choices, setChoices] = useState<GameChoices>(initial);
  const [save, setSave] = useState(true);
  const set = (patch: Partial<GameChoices>) => setChoices((c) => ({ ...c, ...patch }));
  const lockedAreas = AREAS.filter((a) => !entitledAreas.includes(a));

  const availability = useMemo(
    () => (content.loading ? null : GAME_MODULES[game.id].available(content, choices, entitledAreas)),
    [content, choices, entitledAreas, game.id],
  );
  const enough = availability ? availability.have >= Math.min(availability.need, 3) : false;
  const kindsOk = game.kinds.length === 0 || choices.kinds.length > 0;
  const players = choices.bots + 1;

  return (
    <div className={`flex flex-col ${compact ? 'gap-6' : 'max-w-[720px] gap-8'}`}>
      <div className="flex items-center gap-4">
        <GameIcon id={game.id} size={compact ? 52 : 64} />
        <div className="min-w-0 flex-1">
          <h1 className="m-0" style={{ font: `500 ${compact ? 28 : 40}px/1.05 var(--font-display)`, letterSpacing: '-.02em' }}>
            {game.name}
          </h1>
          <p className="m-0 mt-1" style={{ color: 'var(--ink2)', fontSize: compact ? 14 : 16 }}>
            {game.tagline}
          </p>
        </div>
      </div>
      <button type="button" onClick={onHowTo} className="self-start p-0 underline underline-offset-4" style={{ color: 'var(--accd)', font: '500 14.5px/1.2 var(--font-ui)' }}>
        How to play
      </button>

      <Row
        label="Areas"
        hint={
          entitledAreas.length > 1 && choices.areas.length === 0
            ? 'All your areas.'
            : lockedAreas.length > 0
              ? 'A subscription opens the other areas.'
              : undefined
        }
      >
        {entitledAreas.length > 1 && <Chip on={choices.areas.length === 0} onClick={() => set({ areas: [] })}>All</Chip>}
        {AREAS.filter((a) => entitledAreas.includes(a)).map((a) => (
          <Chip key={a} on={choices.areas.includes(a) || entitledAreas.length === 1} disabled={entitledAreas.length === 1} onClick={() => set({ areas: toggle(choices.areas, a) })}>
            {AREA_LABELS[a]}
          </Chip>
        ))}
      </Row>

      {game.categories.length > 1 && (
        <Row label="Structures" hint={choices.categories.length === 0 ? 'Every kind.' : undefined}>
          <Chip on={choices.categories.length === 0} onClick={() => set({ categories: [] })}>All</Chip>
          {game.categories.map((c: Category) => (
            <Chip key={c} on={choices.categories.includes(c)} onClick={() => set({ categories: toggle(choices.categories, c) })}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </Row>
      )}

      {game.kinds.length > 1 && (
        <Row label="Question types" hint={kindsOk ? undefined : 'Pick at least one.'}>
          {game.kinds.map((k: GameKind) => (
            <Chip key={k} on={choices.kinds.includes(k)} onClick={() => set({ kinds: toggle(choices.kinds, k) })}>
              {GAME_KIND_LABELS[k]}
            </Chip>
          ))}
        </Row>
      )}

      {game.rules.map((rule) => (
        <Row key={rule.key} label={rule.label}>
          {rule.options.map((o) => (
            <Chip key={o.value} on={ruleValue(game, choices, rule.key) === o.value} onClick={() => set({ rules: { ...choices.rules, [rule.key]: o.value } })}>
              {o.label}
            </Chip>
          ))}
        </Row>
      ))}

      <Row label={game.id === 'pass-the-patella' ? `Players: you and ${choices.bots} bot${choices.bots === 1 ? '' : 's'}` : 'Bots'} hint="Bots are always labelled. Play your class once class games open.">
        {Array.from({ length: game.bots.max - game.bots.min + 1 }, (_, i) => game.bots.min + i).map((n) => (
          <Chip key={n} on={choices.bots === n} onClick={() => set({ bots: n })}>
            {n === 0 ? 'None' : String(n)}
          </Chip>
        ))}
      </Row>

      {choices.bots > 0 && (
        <Row
          label="Bot level"
          hint={
            choices.botLevel === 'mixed'
              ? 'A spread of bots from Beginner to Master, like a class.'
              : `Right about ${Math.round(BOT_PROFILE[choices.botLevel].accuracy * 100)}% of the time, answering in about ${Math.round(BOT_PROFILE[choices.botLevel].time * 100)}% of the time allowed.`
          }
        >
          {BOT_CHOICES.map((l: BotChoice) => (
            <Chip key={l} on={choices.botLevel === l} onClick={() => set({ botLevel: l })}>
              {BOT_CHOICE_LABELS[l]}
            </Chip>
          ))}
        </Row>
      )}

      <label className="flex min-h-[44px] items-center gap-3 text-[15px]" style={{ color: 'var(--ink2)' }}>
        <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="h-5 w-5" style={{ accentColor: 'var(--acc)' }} />
        Save these as my {game.name} settings
      </label>

      <div className="flex flex-col gap-2">
        {availability && !enough && (
          <p role="status" className="m-0 text-[14.5px]" style={{ color: 'var(--acc2d)' }}>
            Not enough {availability.noun} with these choices{game.id === 'pass-the-patella' ? ` for ${players} players` : ''}. Pick more areas or structure types.
          </p>
        )}
        {availability && enough && availability.have < availability.need && (
          <p role="status" className="m-0 text-[14.5px]" style={{ color: 'var(--ink3)' }}>
            Only {availability.have} {availability.noun} with these choices, so the game will be shorter.
          </p>
        )}
        <button
          type="button"
          disabled={!enough || !kindsOk}
          onClick={() => onStart(choices, save)}
          className="min-h-[52px] rounded-[12px] disabled:opacity-45"
          style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 16px/1 var(--font-ui)', maxWidth: compact ? undefined : 320 }}
        >
          {content.loading ? 'Loading…' : 'Start game'}
        </button>
      </div>
    </div>
  );
}
