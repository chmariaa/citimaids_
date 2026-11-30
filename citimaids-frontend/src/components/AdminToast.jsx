/**
 * Unified Admin Toast Notification component.
 * Frosted dark navy pill matching Services / Citimaids design standards.
 */
export default function AdminToast({ toast }) {
  if (!toast) return null;
  const msg = toast.msg || toast.text || toast.message;
  if (!msg) return null;

  const isError = toast.type === 'error';
  const isInfo = toast.type === 'info';

  return (
    <div
      style={{
        position: 'fixed',
        top: 24,
        right: 24,
        zIndex: 99999,
        padding: '12px 20px',
        borderRadius: 12,
        fontSize: 13,
        fontWeight: 600,
        background: isError
          ? 'rgba(220, 38, 38, 0.88)'
          : isInfo
            ? 'rgba(15, 23, 42, 0.88)'
            : 'rgba(10, 35, 66, 0.88)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        border: '1px solid rgba(255, 255, 255, 0.15)',
        color: '#fff',
        boxShadow: '0 8px 30px rgba(10, 35, 66, 0.22)',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        animation: 'fadeIn 0.2s ease-out',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <svg
        width="15"
        height="15"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2.5"
        style={{ flexShrink: 0 }}
      >
        {isError ? (
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        ) : isInfo ? (
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        )}
      </svg>
      <span>{msg}</span>
    </div>
  );
}
