// Brand loading animation: teen dots uchhalte hain. Poori screen ke bajaye 50vh leta hai
// taake page ke andar (e.g. products grid) bhi theek lage.
function Loader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status" aria-label={label}>
      <div className="flex items-end gap-1.5" aria-hidden="true">
        <span className="h-3 w-3 animate-dot-bounce rounded-full bg-brand-800" />
        <span className="h-3 w-3 animate-dot-bounce rounded-full bg-support [animation-delay:0.15s]" />
        <span className="h-3 w-3 animate-dot-bounce rounded-full bg-touch [animation-delay:0.3s]" />
      </div>
      <span className="text-xs font-medium text-ink-faint">{label}…</span>
    </div>
  );
}

export default Loader;
