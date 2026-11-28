export default function EmptyState({
  icon: Icon,
  image,
  imageAlt = '',
  title,
  description,
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      {image ? (
        <div className="w-40 h-24 rounded-2xl overflow-hidden border border-slate-700/70 shadow-lg mb-4 relative">
          <img
            src={image}
            alt={imageAlt}
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
        </div>
      ) : (
        Icon && (
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/70 flex items-center justify-center text-slate-400 mb-4">
            <Icon className="w-6 h-6" />
          </div>
        )
      )}
      <h3 className="text-base font-semibold text-slate-200">{title}</h3>
      {description && (
        <p className="text-sm text-slate-400 max-w-md mt-1">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
