export default function SectionBanner({
  image,
  imageAlt = '',
  eyebrow,
  title,
  subtitle,
  stats = [],
  actions,
  variant = 'compact',
}) {
  const heightClass =
    variant === 'hero'
      ? 'min-h-[180px] sm:min-h-[220px]'
      : 'min-h-[136px] sm:min-h-[156px]';

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900 shadow-xl ${heightClass} flex items-center`}
    >
      {image && (
        <>
          <img
            src={image}
            alt={imageAlt}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70 scale-[1.01] select-none pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-slate-950/35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/20"
          />
        </>
      )}

      <div className="relative z-10 w-full px-4 py-4 sm:px-7 sm:py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
        <div className="max-w-2xl space-y-2">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-400/30 backdrop-blur-sm">
              {eyebrow}
            </span>
          )}
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
              {subtitle}
            </p>
          )}

          {stats.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {stats.map((item) => (
                <div
                  key={item.label}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 rounded-lg bg-slate-950/75 border border-slate-700/70 backdrop-blur-md text-[11px] sm:text-xs"
                >
                  <span className="text-slate-400">{item.label}:</span>
                  <span className="font-semibold text-white tabular-nums">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
