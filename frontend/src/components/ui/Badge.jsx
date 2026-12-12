const BADGE_CLASSES = {
  success: 'bg-[#4ADE80]/12 text-[#4ADE80] ring-[#4ADE80]/28',
  warning: 'bg-[#F09D2B]/14 text-[#F7B14A] ring-[#F09D2B]/32',
  danger: 'bg-[#EF5350]/14 text-[#FF8A80] ring-[#EF5350]/30',
  info: 'bg-[rgba(243,239,230,0.08)] text-[#F3EFE6] ring-[rgba(243,239,230,0.22)]',
  neutral: 'bg-white/6 text-[#C6C0B4] ring-white/14',
};

const DOT_CLASSES = {
  success: 'bg-[#4ADE80]',
  warning: 'bg-[#F09D2B]',
  danger: 'bg-[#EF5350]',
  info: 'bg-[#F09D2B]',
  neutral: 'bg-[#A19A8E]',
};

export default function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide ring-1 ring-inset ${
        BADGE_CLASSES[variant] || BADGE_CLASSES.neutral
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant] || DOT_CLASSES.neutral}`}
      />
      {children}
    </span>
  );
}
