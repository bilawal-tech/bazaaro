import { FiAlertTriangle, FiCheck } from 'react-icons/fi';

// Poore page / section ke liye "kuch ghalat hua" aur "kaam ho gaya" wali screens.
// Usage:
//   <ErrorState title="Could not load products" message="..." onRetry={reload} />
//   <SuccessState title="Order placed" message="..." action={<Link ...>View order</Link>} />

export function ErrorState({ title = 'Something went wrong', message, onRetry, retryLabel = 'Try again', className = '' }) {
  return (
    <div role="alert" className={`mx-auto flex max-w-md animate-fade-up flex-col items-center px-4 py-14 text-center ${className}`}>
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600">
        <FiAlertTriangle size={28} />
      </span>
      <h2 className="mt-5 text-lg font-semibold">{title}</h2>
      {message && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-6">{retryLabel}</button>
      )}
    </div>
  );
}

export function SuccessState({ title = 'Done', message, action, className = '' }) {
  return (
    <div role="status" className={`mx-auto flex max-w-md animate-fade-up flex-col items-center px-4 py-14 text-center ${className}`}>
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-brand-100 text-brand-800">
        <span className="absolute inset-0 rounded-full bg-brand-300/40 animate-ring-out" aria-hidden="true" />
        <FiCheck size={30} strokeWidth={3} className="relative" />
      </span>
      <h2 className="mt-5 text-lg font-semibold">{title}</h2>
      {message && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
