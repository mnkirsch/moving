import Icon from './Icon'

// Every dashboard widget uses this frame, so headers, padding and
// empty states look the same everywhere.
export default function Widget({ icon, title, meta, action, className = '', children }) {
  return (
    <section className={`widget ${className}`}>
      {(title || action) && (
        <header className="widget-header">
          <div className="widget-title">
            {icon && <span className="widget-icon"><Icon name={icon} size={16} /></span>}
            <span>{title}</span>
            {meta && <span className="widget-meta">{meta}</span>}
          </div>
          {action && <div className="widget-action">{action}</div>}
        </header>
      )}
      <div className="widget-body">{children}</div>
    </section>
  )
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
