export const EDITORIAL_EASE = [0.16, 1, 0.3, 1];
export const SNAPPY_EASE = [0.22, 1, 0.36, 1];

export const EDITORIAL_REVEAL = {
  ease: EDITORIAL_EASE,
  duration: 0.75,
};

export const SNAPPY_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export const WEIGHTED_SPRING = {
  type: 'spring',
  stiffness: 180,
  damping: 26,
  mass: 1,
};

export const ROUTE_TRANSITION = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: EDITORIAL_EASE },
  },
};

export function trackPointerSheen(event) {
  const el = event.currentTarget;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  el.style.setProperty('--my', `${event.clientY - rect.top}px`);
}
