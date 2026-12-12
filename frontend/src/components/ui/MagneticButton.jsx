import { useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { WEIGHTED_SPRING } from '../../lib/motion.js';

const VARIANT_CLASSES = {
  primary:
    'bg-[#F09D2B] text-[#0C0B0A] hover:bg-[#F7B14A] shadow-sm shadow-[#F09D2B]/20 disabled:bg-[#F09D2B]/40 disabled:text-[#0C0B0A]/60',
  secondary:
    'bg-[#1F1C18] text-[#F3EFE6] border border-[rgba(243,239,230,0.22)] hover:border-[#F09D2B] disabled:opacity-45',
};

const SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3 text-sm',
};

/**
 * Signature cursor-magnetic CTA button with weighted spring pull and kinetic label roll.
 */
export default function MagneticButton({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  onClick,
  ...props
}) {
  const buttonRef = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, WEIGHTED_SPRING);
  const springY = useSpring(y, WEIGHTED_SPRING);

  function handlePointerMove(event) {
    if (disabled || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const offsetX = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const offsetY = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    x.set(Math.max(-6, Math.min(6, offsetX * 6)));
    y.set(Math.max(-6, Math.min(6, offsetY * 6)));
  }

  function handlePointerLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.button
      ref={buttonRef}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ x: springX, y: springY }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-lg font-semibold tracking-tight transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0B0A] disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      <span className="inline-flex items-center gap-2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-px">
        {children}
      </span>
    </motion.button>
  );
}
