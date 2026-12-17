import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { EmojiContainer } from '@/components/EmojiContainer';
import { colorForEmoji } from '@/components/ColorWheelPicker';
import { RelativePhrase } from '@/components/RelativePhrase';
import { useLegacyTimeFormat } from '@/lib/useLegacyTimeFormat';
import type { HolidaySuggestion } from '@/lib/holidays';

interface Props {
  suggestions: HolidaySuggestion[];
  /** card is the suggestion's element, for the flight into the list. */
  onAdd: (suggestion: HolidaySuggestion, card: HTMLElement | null) => void;
  onDismiss: (suggestion: HolidaySuggestion) => void;
}

const EXIT_MS = 260;

/** Holidays and milestone birthdays. + creates the countdown, X hides it for this year. */
export function HolidaySuggestions({ suggestions, onAdd, onDismiss }: Props) {
  const { t } = useTranslation();
  const legacy = useLegacyTimeFormat();
  const [leaving, setLeaving] = useState<string[]>([]);
  if (suggestions.length === 0) return null;

  const dismiss = (s: HolidaySuggestion) => {
    setLeaving((l) => [...l, s.id]);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      onDismiss(s);
      setLeaving((l) => l.filter((id) => id !== s.id));
    }, reduced ? 0 : EXIT_MS);
  };

  return (
    <section className="space-y-3 w-full animate-fade-in" aria-label={t('holidays.sectionTitle', { count: suggestions.length })}>
      {/* Sentence case like the card titles: the uppercase web section label is not used in the app. */}
      <h2 className="text-lg font-semibold text-foreground pl-1">
        {t('holidays.sectionTitle', { count: suggestions.length })}
      </h2>
      <div>
        {suggestions.map((s, i) => {
          const title = s.label ?? t(`holidays.names.${s.key}`);
          const isLeaving = leaving.includes(s.id);
          return (
            // Collapses its own height (grid 1fr -> 0fr) so the card below slides up instead of jumping.
            <div
              key={s.id}
              className="grid motion-reduce:transition-none"
              style={{
                gridTemplateRows: isLeaving ? '0fr' : '1fr',
                opacity: isLeaving ? 0 : 1,
                transform: isLeaving ? 'translateX(24px) scale(0.97)' : 'none',
                transition: `grid-template-rows ${EXIT_MS}ms cubic-bezier(0.23, 1, 0.32, 1), opacity ${EXIT_MS * 0.7}ms ease-out, transform ${EXIT_MS}ms cubic-bezier(0.23, 1, 0.32, 1)`,
              }}
            >
              <div className="min-h-0 overflow-hidden">
                <div className={i < suggestions.length - 1 ? 'pb-2' : ''}>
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
                      onClick={(e) => onAdd(s, e.currentTarget.closest<HTMLElement>('[data-suggestion-card]'))}
                      disabled={isLeaving}
                      aria-label={t('holidays.addAria', { name: title })}
                      // Corners match the FAB's proportion (18px on 72px = 1/4 of the size).
                      className="wo-primary flex items-center justify-center w-9 h-9 rounded-[9px] transition-transform duration-150 active:scale-[0.92] outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => dismiss(s)}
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
  );
}
