export default function Spinner({ label = 'Loading...', className = '' }) {
  return (
    <div role="status" className={`inline-flex items-center gap-2.5 text-[#C6C0B4] ${className}`}>
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-[rgba(243,239,230,0.18)] border-t-[#F09D2B]"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
