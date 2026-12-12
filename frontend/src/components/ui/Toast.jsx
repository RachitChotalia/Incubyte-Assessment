import { motion } from 'motion/react';
import { SNAPPY_SPRING } from '../../lib/motion.js';
import { AlertCircleIcon, CheckCircleIcon, SparklesIcon, XIcon } from './Icons.jsx';

const BAR_COLORS = {
  success: 'bg-[#4ADE80]',
  warning: 'bg-[#F09D2B]',
  error: 'bg-[#EF5350]',
  info: 'bg-[#F09D2B]',
};

const ICON_COLORS = {
  success: 'text-[#4ADE80]',
  warning: 'text-[#F09D2B]',
  error: 'text-[#EF5350]',
  info: 'text-[#F09D2B]',
};

/**
 * Token-aligned FOYER editorial notification banner/toast with accent status bar.
 */
export default function Toast({
  variant = 'success',
  title,
  children,
  onDismiss,
  className = '',
}) {
  const role = variant === 'error' ? 'alert' : 'status';
  const Icon =
    variant === 'success'
      ? CheckCircleIcon
      : variant === 'info'
        ? SparklesIcon
        : AlertCircleIcon;

  return (
    <motion.div
      role={role}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={SNAPPY_SPRING}
      className={`relative overflow-hidden rounded-xl border border-[rgba(243,239,230,0.18)] bg-[#1F1C18] pl-4 pr-3 py-3.5 text-sm text-[#F3EFE6] shadow-xl shadow-black/50 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1 ${BAR_COLORS[variant] || BAR_COLORS.info}`}
      />
      <div className="flex items-start gap-3 pl-1">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLORS[variant] || ICON_COLORS.info}`} />
        <div className="min-w-0 flex-1">
          {title && <p className="font-display font-bold tracking-tight text-[#F3EFE6]">{title}</p>}
          <div className={title ? 'mt-1 text-[#C6C0B4]' : ''}>{children}</div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#A19A8E] transition-colors hover:bg-white/8 hover:text-[#F3EFE6]"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </motion.div>
  );
}
