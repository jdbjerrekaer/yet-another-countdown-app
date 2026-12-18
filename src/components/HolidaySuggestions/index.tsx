import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { EmojiContainer } from '@/components/EmojiContainer';
import { colorForEmoji } from '@/components/ColorWheelPicker';
import { RelativePhrase } from '@/components/RelativePhrase';
import { useLegacyTimeFormat } from '@/lib/useLegacyTimeFormat';
import type { HolidaySuggestion } from '@/lib/holidays';

interface Props {
  suggestions: HolidaySuggestion[];
  /** card is the suggestion's element, for the flight into the list. Resolves once the card has left its slot. */
  onAdd: (suggestion: HolidaySuggestion, card: HTMLElement | null) => Promise<void>;
  onDismiss: (suggestion: HolidaySuggestion) => void;
}

const EXIT_MS = 260;
const ENTER_MS = 340;
const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

/** enter: about to grow in. leave: closing up. hold: its card is flying into the list. */
type Phase = 'enter' | 'leave' | 'hold';

/**
 * Holidays and milestone birthdays. + creates the countdown, X hides it for this year.
 * The list it draws trails `suggestions`: a card that goes away closes up first, and only
 * then does a new one grow in, so nothing pops or jumps.
 */
export function HolidaySuggestions({ suggestions, onAdd, onDismiss }: Props) {
  const { t } = useTranslation();
  const legacy = useLegacyTimeFormat();
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(suggestions);
  const [phase, setPhase] = useState<Record<string, Phase>>({});
  const [open, setOpen] = useState(suggestions.length > 0);
  const current = useRef(suggestions);
  current.current = suggestions;
  const idsKey = suggestions.map((s) => s.id).join('|');

  const setP = (id: string, p: Phase | null) =>
    setPhase((prev) => { const next = { ...prev }; if (p) next[id] = p; else delete next[id]; return next; });

  const close = (id: string) => {
    setP(id, 'leave');
    window.setTimeout(() => { setShown((l) => l.filter((x) => x.id !== id)); setP(id, null); }, reduced ? 0 : EXIT_MS);
  };

  useLayoutEffect(() => {
    const ids = new Set(current.current.map((s) => s.id));
    const gone = shown.filter((s) => !ids.has(s.id) && !phase[s.id]);
    if (gone.length) { gone.forEach((s) => close(s.id)); return; }
    if (Object.values(phase).some((p) => p !== 'enter')) return; // wait for the slot to close
    const shownIds = new Set(shown.map((s) => s.id));
    const added = current.current.filter((s) => !shownIds.has(s.id));
    if (!added.length) return;
    setShown(current.current);
    if (reduced) return;
    setPhase((prev) => ({ ...prev, ...Object.fromEntries(added.map((s) => [s.id, 'enter' as Phase])) }));
    // Two frames so the collapsed state is painted before it grows.
    requestAnimationFrame(() => requestAnimationFrame(() => added.forEach((s) => setP(s.id, null))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, shown, phase]);

  // The whole section (heading too) grows in when it appears and closes when it empties.
  useEffect(() => {
    if (suggestions.length === 0) { setOpen(false); return; }
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    return () => cancelAnimationFrame(raf);
  }, [suggestions.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (shown.length === 0) return null;

  const add = (s: HolidaySuggestion, card: HTMLElement | null) => {
    setP(s.id, 'hold');
    onAdd(s, card)
      .catch(() => {})
      .then(() => (current.current.some((x) => x.id === s.id) ? setP(s.id, null) : close(s.id)));
  };

  const byId = new Map(suggestions.map((s) => [s.id, s]));
  const transition = (ms: number) => reduced ? 'none'
    : `grid-template-rows ${ms}ms ${EASE}, opacity ${Math.round(ms * 0.7)}ms ease-out, transform ${ms}ms ${EASE}`;

  return (
    <div className="grid w-full" style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0, transition: transition(open ? ENTER_MS : EXIT_MS) }}>
    <section className="min-h-0 overflow-hidden space-y-3 w-full" aria-label={t('holidays.sectionTitle', { count: shown.length })}>
      {/* Sentence case like the card titles: the uppercase web section label is not used in the app. */}
      <h2 className="text-lg font-semibold text-foreground pl-1">
        {t('holidays.sectionTitle', { count: shown.length })}
      </h2>
      <div>
        {shown.map((item, i) => {
          const s = byId.get(item.id) ?? item;
          const title = s.label ?? t(`holidays.names.${s.key}`);
          const p = phase[s.id];
          const isLeaving = p === 'leave' || p === 'hold';
          const collapsed = p === 'enter' || p === 'leave';
          return (
            // Grows and collapses its own height (grid 0fr <-> 1fr) so the cards around it slide instead of jumping.
            <div
              key={s.id}
              className="grid"
              style={{
                gridTemplateRows: collapsed ? '0fr' : '1fr',
                opacity: collapsed ? 0 : 1,
                transform: p === 'enter' ? 'translateY(8px) scale(0.97)' : p === 'leave' ? 'translateX(24px) scale(0.97)' : 'none',
                transition: transition(p === 'leave' ? EXIT_MS : ENTER_MS),
              }}
            >
              <div className="min-h-0 overflow-hidden">
                <div className={i < shown.length - 1 ? 'pb-2' : ''}>
                  <div
                    data-suggestion-card
                    // Same surface as a countdown card; the heading and + mark it as a suggestion.
                    className="w-full p-4 flex items-center gap-4 rounded-2xl"
                    style={{ backgroundColor: 'hsl(var(--card))' }}
                  >
                    <EmojiContainer emoji={s.emoji} color={colorForEmoji(s.emoji)} size={48} radius={12} emojiClassName="text-2xl" />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground truncate">{title}</h3>
                      <div className="flex items-center gap-1 min-w-0 text-sm text-muted-foreground">
                        {s.age && <span className="flex-shrink-0">{t('holidays.turns', { age: s.age })} ·</span>}
                        <RelativePhrase className="text-sm text-muted-foreground" target={s.date} includeTime={s.hasTime} legacy={legacy} />
                      </div>
                    </div>
                    <button
                      onClick={(e) => add(s, e.currentTarget.closest<HTMLElement>('[data-suggestion-card]'))}
                      disabled={isLeaving}
                      aria-label={t('holidays.addAria', { name: title })}
                      // Corners match the FAB's proportion (18px on 72px = 1/4 of the size).
                      className="wo-primary flex items-center justify-center w-9 h-9 rounded-[9px] transition-transform duration-150 active:scale-[0.92] outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => onDismiss(s)}
                      disabled={isLeaving}
                      aria-label={t('holidays.dismissAria', { name: title })}
                      className="-mr-1 p-1.5 rounded-full text-muted-foreground transition-transform duration-150 active:scale-90 outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
    </div>
  );
}
