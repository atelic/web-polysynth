import { ReactNode, useId } from 'react'
import { MinimizablePanel, togglePanel, usePanelMinimized } from '../../hooks/useMinimizedPanels'

interface ModulePanelProps {
  title: string
  children: ReactNode
  className?: string
  /** Optional readout shown beside the title */
  titleExtra?: ReactNode
  /** Lets the panel shrink to its title bar */
  panelId?: MinimizablePanel
  /** The settings worth seeing while the panel is minimized */
  summary?: string
}

export function ModulePanel({
  title,
  children,
  className = '',
  titleExtra,
  panelId,
  summary,
}: ModulePanelProps) {
  const isMinimized = usePanelMinimized(panelId)
  const contentId = useId()

  return (
    <div className={`module-panel ${isMinimized ? 'is-minimized' : ''} ${className}`}>
      <div className={`module-title ${panelId ? 'module-title--toggle' : ''}`}>
        <h3>
          {panelId ? (
            <button
              type="button"
              className="module-toggle"
              title={isMinimized ? `Expand ${title}` : `Minimize ${title}`}
              aria-expanded={!isMinimized}
              aria-controls={isMinimized ? undefined : contentId}
              onClick={() => togglePanel(panelId)}
            >
              <svg className="module-toggle__icon" viewBox="0 0 12 8" aria-hidden="true">
                <path d="M1 1.5 6 6.5 11 1.5" />
              </svg>
              <span>{title}</span>
              {isMinimized && summary ? (
                <span className="module-toggle__summary">{summary}</span>
              ) : null}
            </button>
          ) : (
            title
          )}
        </h3>
        {titleExtra && !isMinimized ? (
          <div className="module-title__extra">{titleExtra}</div>
        ) : null}
      </div>
      {isMinimized ? null : panelId ? (
        <div id={contentId} className="module-content">
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  )
}
