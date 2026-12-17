import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { EmojiContainer } from '@/components/EmojiContainer';
import { colorForEmoji } from '@/components/ColorWheelPicker';
import { RelativePhrase } from '@/components/RelativePhrase';
import { useLegacyTimeFormat } from '@/lib/useLegacyTimeFormat';
import type { HolidaySuggestion } from '@/lib/holidays';

interface Props {
  suggestions: HolidaySuggestion[];
  onAdd: (suggestion: HolidaySuggestion) => void;
  onDismiss: (suggestion: HolidaySuggestion) => void;
}

/** Holidays and milestone birthdays. Offered, never auto-created: Add opens the editor prefilled, X hides it for this year. */
export function HolidaySuggestions({ suggestions, onAdd, onDismiss }: Props) {
  const { t } = useTranslation();
  const legacy = useLegacyTimeFormat();
  if (suggestions.length === 0) return null;

  return (
    <section className="space-y-3 w-full animate-fade-in" aria-label={t('holidays.sectionTitle', { count: suggestions.length })}>
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider pl-4">
        {t('holidays.sectionTitle', { count: suggestions.length })}
      </h2>
      <div className="space-y-2">
        {suggestions.map((s) => {
          const title = s.label ?? t(`holidays.names.${s.key}`);
          return (
            <div
              key={s.id}
              // Same surface as a countdown card; the heading and Add mark it as a suggestion.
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
                onClick={() => onAdd(s)}
                aria-label={t('holidays.addAria', { name: title })}
                // Action icon trails the label; the icon side gets 4px less padding.
                // Corners match the FAB's proportion (18px on 72px = 1/4 of the height).
                className="wo-primary flex items-center gap-1 h-9 rounded-[9px] pl-3.5 pr-2.5 text-sm font-semibold transition-transform duration-150 active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {t('holidays.add')}
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDismiss(s)}
                aria-label={t('holidays.dismissAria', { name: title })}
                className="-mr-1 p-1.5 rounded-full text-muted-foreground transition-transform duration-150 active:scale-90 outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
