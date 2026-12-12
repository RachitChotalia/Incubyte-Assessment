export default function FormField({
  id,
  label,
  type = 'text',
  error,
  hint,
  className = '',
  ...inputProps
}) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-[#C6C0B4]">
        {label}
      </label>
      <input
        id={id}
        type={type}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`mt-1.5 block h-10 w-full rounded-lg border bg-[#0C0B0A] px-3.5 py-2 text-sm text-[#F3EFE6] placeholder:text-[#A19A8E]/70 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-[#161412] disabled:text-[#A19A8E] ${
          error
            ? 'border-[#EF5350] focus:border-[#EF5350] focus:ring-[#EF5350]/20'
            : 'border-[rgba(243,239,230,0.18)] hover:border-[rgba(243,239,230,0.34)] focus:border-[#F09D2B] focus:ring-[#F09D2B]/20'
        }`}
        {...inputProps}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-[#A19A8E]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-[#EF5350]">
          {error}
        </p>
      )}
    </div>
  );
}
