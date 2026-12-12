import { motion } from 'motion/react';
import { SNAPPY_SPRING } from '../../lib/motion.js';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function RollingDigit({ digit }) {
  return (
    <span className="relative inline-block h-[1.2em] w-[0.62em] overflow-hidden align-top leading-[1.2em]">
      <motion.span
        initial={false}
        animate={{ y: `-${digit * 10}%` }}
        transition={SNAPPY_SPRING}
        className="flex flex-col items-center"
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.2em] leading-[1.2em]">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/**
 * Animated monospace odometer readout that smoothly rolls individual digits
 * while keeping a single accessible string for screen readers and tests.
 */
export default function RollingNumber({ value, className = '' }) {
  const text = String(value ?? '');

  return (
    <span className={`inline-flex items-baseline font-mono-tabular tabular-nums ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex items-baseline leading-[1.2em]">
        {Array.from(text).map((char, idx) =>
          /\d/.test(char) ? (
            <RollingDigit key={`${idx}-${text.length}`} digit={Number(char)} />
          ) : (
            <span key={`sym-${idx}`} className="inline-block leading-[1.2em]">
              {char}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
