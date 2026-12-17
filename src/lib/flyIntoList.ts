// Add-from-suggestion flight: a fixed clone of the suggestion card lifts toward
// the user, flies to the new card's slot, settles down and pops an emoji burst.
// A clone on <body> so no list ancestor with overflow:hidden can clip it.

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Call on tap. Returns `land`, to call once the new card is in the DOM (null if it never appeared). */
export function startFlight(card: HTMLElement, emoji: string): (target: HTMLElement | null) => void {
  if (reducedMotion() || !card.animate) return () => {};

  const from = card.getBoundingClientRect();
  const clone = card.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('button').forEach((b) => b.remove());
  Object.assign(clone.style, {
    position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    margin: '0', zIndex: '9999', pointerEvents: 'none', transformOrigin: 'center', willChange: 'transform',
  });
  document.body.appendChild(clone);
  card.style.visibility = 'hidden';

  // Lift: the card comes toward the user (bigger, deeper shadow) before it travels.
  const LIFTED = 'scale(1.07)';
  const LIFT_SHADOW = '0 24px 48px -12px rgba(0,0,0,0.45)';
  const lift = clone.animate(
    [{ transform: 'none', boxShadow: '0 0 0 rgba(0,0,0,0)' }, { transform: LIFTED, boxShadow: LIFT_SHADOW }],
    { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' },
  );

  return (target) => {
    if (!target) {
      clone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => clone.remove();
      card.style.visibility = '';
      return;
    }
    const to = target.getBoundingClientRect();
    const dx = to.left - from.left;
    const dy = to.top - from.top;
    target.style.visibility = 'hidden';

    // Wait out the lift, then travel while still lifted and settle down into the slot.
    // Uniform scale only: no rotation or squash, so it never reads as flipping.
    lift.finished.then(() => {
      const flight = clone.animate(
        [
          { offset: 0, transform: LIFTED, boxShadow: LIFT_SHADOW },
          { offset: 0.7, transform: `translate(${dx}px, ${dy}px) ${LIFTED}`, boxShadow: LIFT_SHADOW, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
          { offset: 1, transform: `translate(${dx}px, ${dy}px)`, boxShadow: '0 0 0 rgba(0,0,0,0)' },
        ],
        { duration: 760, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' },
      );
      flight.onfinish = () => {
        target.style.visibility = '';
        clone.remove();
        burst(to, emoji);
      };
    });
  };
}

/** A ring of the countdown's emoji popping out of its tile. */
function burst(rect: DOMRect, emoji: string) {
  const cx = rect.left + 40; // the 48px emoji tile sits 16px in
  const cy = rect.top + rect.height / 2;
  const count = 10;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.textContent = emoji;
    Object.assign(p.style, { position: 'fixed', left: `${cx}px`, top: `${cy}px`, fontSize: '20px', zIndex: '9999', pointerEvents: 'none', lineHeight: '1' });
    document.body.appendChild(p);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 50 + Math.random() * 40;
    p.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(1) rotate(${(Math.random() - 0.5) * 90}deg)`, opacity: 0 },
      ],
      { duration: 650 + Math.random() * 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' },
    ).onfinish = () => p.remove();
  }
}
