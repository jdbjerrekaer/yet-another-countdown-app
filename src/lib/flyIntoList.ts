// Add-from-suggestion flight: a fixed clone of the suggestion card lifts toward
// the user, flies to the new card's slot, settles down and pops an emoji burst.

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const LIFTED = 'scale(1.06)';

/**
 * Call on tap. Returns `land`, to call once the new card is in the DOM (null if it never appeared).
 * `onLeft` fires once the card has left its suggestion slot, so the slot can close behind it.
 * Only transform and opacity animate (GPU-composited), so nothing re-lays out or repaints per frame.
 */
export function startFlight(card: HTMLElement, emoji: string, onLeft: () => void): (target: HTMLElement | null) => void {
  if (reducedMotion() || !card.animate) { onLeft(); return () => {}; }

  const from = card.getBoundingClientRect();
  const radius = getComputedStyle(card).borderRadius;
  // A fixed ghost on <body> so no list ancestor with overflow:hidden can clip it.
  const ghost = document.createElement('div');
  Object.assign(ghost.style, {
    position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    zIndex: '9999', pointerEvents: 'none', willChange: 'transform',
  });
  // Two layers: the ghost moves (ride down with the list, then fly), the lifter scales.
  const lifter = document.createElement('div');
  Object.assign(lifter.style, { position: 'absolute', inset: '0', transformOrigin: 'center', willChange: 'transform' });
  // The lift shadow is its own layer whose opacity fades: animating box-shadow repaints every frame.
  const shadow = document.createElement('div');
  Object.assign(shadow.style, {
    position: 'absolute', inset: '0', borderRadius: radius, opacity: '0', willChange: 'opacity',
    boxShadow: '0 24px 48px -12px rgba(0,0,0,0.45), 0 8px 16px -8px rgba(0,0,0,0.2)',
  });
  const clone = card.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('button').forEach((b) => b.remove());
  Object.assign(clone.style, { position: 'relative', width: '100%', height: '100%', margin: '0' });
  lifter.append(shadow, clone);
  ghost.append(lifter);
  document.body.appendChild(ghost);
  card.style.visibility = 'hidden';

  // Lift: the card comes toward the user before it travels.
  const LIFT_MS = 200;
  lifter.animate([{ transform: 'none' }, { transform: LIFTED }], { duration: LIFT_MS, easing: EASE_OUT, fill: 'forwards' });
  shadow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LIFT_MS, easing: EASE_OUT, fill: 'forwards' });

  return (target) => {
    if (!target) {
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => ghost.remove();
      card.style.visibility = '';
      onLeft();
      return;
    }
    target.style.visibility = 'hidden';

    // The new card already takes its space; everything below it starts where it was and
    // slides down (FLIP), so the suggestions move out of the way without re-layout each frame.
    // The lifted card rides down with them (to where the layout now puts it, measured before the
    // FLIP offsets it back), then flies up into its slot.
    const rideY = card.isConnected ? card.getBoundingClientRect().top - from.top : 0;
    const slot = target.closest<HTMLElement>('[data-list-slot]') ?? target;
    const push = slot.offsetHeight + parseFloat(getComputedStyle(slot).marginTop || '0');
    const PUSH_MS = 420;
    for (let el = slot.closest('section')?.nextElementSibling; el; el = el.nextElementSibling) {
      (el as HTMLElement).animate([{ transform: `translateY(${-push}px)` }, { transform: 'none' }], { duration: PUSH_MS, easing: EASE_OUT });
    }
    const rodeDown = `translate(0px, ${rideY}px)`;
    const ride = ghost.animate([{ transform: 'none' }, { transform: rodeDown }], { duration: PUSH_MS, easing: EASE_OUT, fill: 'forwards' });

    const to = target.getBoundingClientRect(); // final: the layout already holds the new card
    const move = `translate(${to.left - from.left}px, ${to.top - from.top}px)`;
    ride.finished.then(() => {
      // Travel while lifted, then settle down into the slot. Uniform scale only: no rotation or squash.
      const FLY_MS = 640;
      const flight = ghost.animate([{ transform: rodeDown }, { transform: move }], { duration: FLY_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
      lifter.animate([{ transform: LIFTED, offset: 0 }, { transform: LIFTED, offset: 0.72, easing: EASE_OUT }, { transform: 'scale(1)', offset: 1 }], { duration: FLY_MS, fill: 'forwards' });
      shadow.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.72 }, { opacity: 0, offset: 1 }], { duration: FLY_MS, fill: 'forwards' });
      window.setTimeout(onLeft, 240); // clear of its old slot by now
      flight.onfinish = () => {
        // Cross-fade into the real card instead of swapping, so the landing has no pop.
        target.style.visibility = '';
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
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
