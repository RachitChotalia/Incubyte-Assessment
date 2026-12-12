const VARIANT_CLASSES = {
  primary:
    'bg-[#F09D2B] text-[#0C0B0A] hover:bg-[#F7B14A] shadow-xs shadow-[#F09D2B]/20 focus-visible:ring-[#F09D2B] disabled:bg-[#F09D2B]/40 disabled:text-[#0C0B0A]/60 disabled:shadow-none',
  secondary:
    'bg-[#1F1C18] text-[#F3EFE6] border border-[rgba(243,239,230,0.22)] hover:bg-[#2A2620] hover:border-[rgba(243,239,230,0.4)] focus-visible:ring-[#F09D2B] disabled:text-[#A19A8E]/50 disabled:border-[rgba(243,239,230,0.10)] disabled:bg-[#161412]',
  danger:
    'bg-[#EF5350] text-[#0C0B0A] hover:bg-[#F46B68] focus-visible:ring-[#EF5350] disabled:bg-[#EF5350]/40 disabled:text-[#0C0B0A]/60',
  ghost:
    'bg-transparent text-[#C6C0B4] hover:bg-white/6 hover:text-[#F3EFE6] focus-visible:ring-[#F09D2B] disabled:text-[#A19A8E]/40',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold tracking-tight transition-all duration-150 active:scale-[0.98] disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0B0A] disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
