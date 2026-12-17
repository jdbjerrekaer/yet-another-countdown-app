// Add-from-suggestion flight: a fixed clone of the suggestion card lifts off,
// arcs into the new card's slot in the list and lands with an emoji burst.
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
    margin: '0', zIndex: '9999', pointerEvents: 'none', transformOrigin: 'top left', willChange: 'transform',
  });
  document.body.appendChild(clone);
  card.style.visibility = 'hidden';

  // Lift right away so the tap answers before the save finishes.
  const lift = clone.animate(
    [{ transform: 'none', boxShadow: '0 0 0 rgba(0,0,0,0)' },
     { transform: 'scale(1.04) rotate(-1.5deg)', boxShadow: '0 18px 40px -12px rgba(0,0,0,0.35)' }],
    { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' },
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
    const sx = to.width / from.width;
    const sy = to.height / from.height;
    const arc = -Math.min(120, 40 + Math.abs(dy) * 0.25); // higher arc for longer trips
    target.style.visibility = 'hidden';
    lift.cancel();

    const flight = clone.animate(
      [
        { offset: 0, transform: 'scale(1.04) rotate(-1.5deg)', boxShadow: '0 18px 40px -12px rgba(0,0,0,0.35)' },
        { offset: 0.5, transform: `translate(${dx * 0.5}px, ${dy * 0.5 + arc}px) scale(${1.08 * sx}, ${1.08 * sy}) rotate(2deg)`, boxShadow: '0 28px 50px -14px rgba(0,0,0,0.35)' },
        { offset: 0.82, transform: `translate(${dx}px, ${dy + 6}px) scale(${0.98 * sx}, ${0.98 * sy})`, boxShadow: '0 6px 14px -8px rgba(0,0,0,0.25)' },
        { offset: 1, transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, boxShadow: '0 0 0 rgba(0,0,0,0)' },
      ],
      { duration: 820, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' },
    );
    flight.onfinish = () => {
      target.style.visibility = '';
      clone.remove();
      target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
      burst(to, emoji);
    };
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
