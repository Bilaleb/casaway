import { activeStrings } from '../../data/depots.js';

/**
 * Sidebar chrome for the Casaway depot explorer.
 *
 * Keeps the glassmorphism layout from the existing App.css and exposes
 * the search, filter, depot list, and route details as a single
 * responsive panel.
 */
export function Sidebar({
  eyebrow = activeStrings().atlasLabel,
  heading = activeStrings().heroTitle,
  subheading,
  description,
  children,
  className,
  onClose,
  closeLabel = activeStrings().closePanel,
  ariaLabel = activeStrings().sidebarAria,
}) {
  return (
    <aside
      className={`sidebar ${className ?? ''}`}
      aria-label={ariaLabel}
    >
      <div className="side-head">
        <p className="eyebrow">{eyebrow}</p>
        {onClose && (
          <button
            type="button"
            className="sheet-close-btn"
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
        <h2>{heading}</h2>
        {subheading && <p className="side-sub">{subheading}</p>}
        {description && <p>{description}</p>}
      </div>

      {children}
    </aside>
  );
}

export default Sidebar;

export function SidebarSearch({
  query,
  onQueryChange,
  placeholder,
  label,
  showClear = false,
  onClear,
  clearLabel = activeStrings().searchClear,
}) {
  return (
    <div className="search-wrap">
      <label className="search-box">
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="8.8" cy="8.8" r="5.8" stroke="currentColor" strokeWidth="1.5" />
          <path d="m13.2 13.2 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          placeholder={placeholder ?? activeStrings().searchPlaceholder}
          autoComplete="off"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          aria-label={label ?? activeStrings().searchLabel}
        />
        {showClear && query && (
          <button
            type="button"
            className="search-clear"
            onClick={onClear}
            aria-label={clearLabel}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </label>
    </div>
  );
}

