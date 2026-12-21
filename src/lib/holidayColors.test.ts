import { describe, it, expect } from 'vitest';
import { colorForEmoji } from '@/components/ColorWheelPicker';
import { COLOR_PALETTE } from '@/lib/colorPalette';
import { HOLIDAYS } from '@/lib/holidays';

describe('suggestion colours', () => {
  it('gives every suggested emoji a palette colour, like the editor does', () => {
    const emojis = new Set(['🎂', ...Object.values(HOLIDAYS).flat().map((h) => h.emoji)]);
    for (const e of emojis) expect(COLOR_PALETTE.includes(colorForEmoji(e))).toBe(true);
  });

  it('does not paint every suggestion the same colour', () => {
    const colors = new Set(Object.values(HOLIDAYS).flat().map((h) => colorForEmoji(h.emoji)));
    expect(colors.size > 1).toBe(true);
  });
});
