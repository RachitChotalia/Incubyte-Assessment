import { AlertCircleIcon, CheckCircleIcon, SparklesIcon } from './Icons.jsx';

const ALERT_CLASSES = {
  error: 'border-[#EF5350]/35 bg-[#EF5350]/10 text-[#F3EFE6]',
  success: 'border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#F3EFE6]',
  warning: 'border-[#F09D2B]/35 bg-[#F09D2B]/10 text-[#F3EFE6]',
  info: 'border-[rgba(243,239,230,0.18)] bg-[#1F1C18] text-[#F3EFE6]',
};

const ICON_CLASSES = {
  error: 'text-[#EF5350]',
  success: 'text-[#4ADE80]',
  warning: 'text-[#F09D2B]',
  info: 'text-[#F09D2B]',
};

export default function Alert({ children, variant = 'info', title, className = '' }) {
  const role = variant === 'error' ? 'alert' : 'status';
  const Icon =
    variant === 'success'
      ? CheckCircleIcon
      : variant === 'info'
        ? SparklesIcon
        : AlertCircleIcon;

  return (
    <div
      role={role}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        ALERT_CLASSES[variant] || ALERT_CLASSES.info
      } ${className}`}
    >
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_CLASSES[variant] || ICON_CLASSES.info}`}
      />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-[#F3EFE6]">{title}</p>}
        <div className={`${title ? 'mt-0.5 text-[#C6C0B4]' : ''}`}>{children}</div>
      </div>
    </div>
  );
}
