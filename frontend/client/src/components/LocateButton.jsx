/**
 * Floating glassmorphic "Locate Me" button.
 * Calls the parent's onLocate handler, which requests the user position,
 * centres the map on it and lists the nearest depots.
 */
export default function LocateButton({ onLocate }) {
  return (
    <button
      type="button"
      className="locate-fab fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center w-12 h-12 rounded-full backdrop-blur-md border border-white/10 shadow-lg transition-transform hover:scale-110"
      style={{
        background: 'rgba(255, 255, 255, 0.7)',
        backdropFilter: 'blur(20px)',
      }}
      onClick={onLocate}
      aria-label="Locate me"
      title="Locate me"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        style={{ color: '#2f93c8' }}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
      </svg>
    </button>
  );
}
