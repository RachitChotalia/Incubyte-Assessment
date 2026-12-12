export default function Spinner({ label = 'Loading...', className = '' }) {
  return (
    <div role="status" className={`inline-flex items-center gap-2 text-slate-600 ${className}`}>
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"
      />
      <span className="text-sm">{label}</span>
    </div>
  );
}
