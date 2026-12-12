/**
 * Shared widescreen FOYER two-column obsidian auth layout preserving clean document hierarchy.
 */
export default function AuthPortalShell({
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  statement,
  statementAccent,
  description,
  highlights = [],
  disclaimer,
  deskBadge,
  title,
  subtitle,
  children,
  footer,
}) {
  return (
    <section className="mx-auto my-6 max-w-5xl overflow-hidden rounded-2xl border border-[rgba(243,239,230,0.16)] bg-[#161412] shadow-2xl shadow-black/60 lg:grid lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[rgba(243,239,230,0.10)] bg-[#0C0B0A] p-8 text-[#F3EFE6] lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 78% 72% at 18% 15%, rgba(240, 157, 43, 0.2), transparent 62%), linear-gradient(to right, rgba(243, 239, 230, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(243, 239, 230, 0.035) 1px, transparent 1px)',
            backgroundSize: 'auto, 44px 44px, 44px 44px',
          }}
        />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(243,239,230,0.16)] bg-[#161412]/90 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#F09D2B]">
            {EyebrowIcon && <EyebrowIcon className="h-3.5 w-3.5" />}
            <span>{eyebrow}</span>
          </div>

          <p className="mt-7 font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-[#F3EFE6]">
            {statement}{' '}
            {statementAccent && (
              <span className="font-serif-editorial font-normal italic text-[#F09D2B]">
                {statementAccent}
              </span>
            )}
          </p>

          <p className="mt-3.5 text-sm leading-relaxed text-[#C6C0B4]">{description}</p>
        </div>

        <div className="relative space-y-4">
          {highlights.length > 0 && (
            <ul className="space-y-3 border-t border-[rgba(243,239,230,0.10)] pt-5 font-mono text-xs text-[#C6C0B4]">
              {highlights.map(({ icon: ItemIcon, text, accentClass = 'text-[#F09D2B]' }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <ItemIcon className={`mt-0.5 h-4 w-4 shrink-0 ${accentClass}`} />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          )}

          {disclaimer && (
            <p className="rounded-xl border border-[rgba(243,239,230,0.12)] bg-[#161412]/80 p-3.5 font-mono text-[11px] leading-relaxed text-[#A19A8E]">
              {disclaimer}
            </p>
          )}
        </div>
      </div>

      <div className="p-7 sm:p-10 lg:col-span-7">
        {deskBadge && (
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#F09D2B]/30 bg-[#F09D2B]/12 px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#F7B14A]">
            {deskBadge.icon && <deskBadge.icon className="h-3.5 w-3.5" />}
            <span>{deskBadge.label}</span>
          </div>
        )}

        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#F3EFE6] sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-[#C6C0B4]">{subtitle}</p>

        {children}

        {footer && (
          <div className="mt-6 space-y-2 border-t border-[rgba(243,239,230,0.10)] pt-5 text-center text-sm text-[#C6C0B4]">
            {footer}
          </div>
        )}
      </div>
    </section>
  );
}
