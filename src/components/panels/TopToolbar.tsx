import {
  IconActionLogo,
  IconCycle,
  IconFitView,
  IconMenu,
  IconRedo,
  IconShape,
  IconUndo,
} from '../ui/Icons';
import './TopToolbar.css';

interface TopToolbarProps {
  isMobile: boolean;
  fileName: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onAddNode: () => void;
  onAddShape: () => void;
  onFitView: () => void;
  onOpenMenu: () => void;
}

export function TopToolbar({
  isMobile,
  fileName,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onAddNode,
  onAddShape,
  onFitView,
  onOpenMenu,
}: TopToolbarProps) {
  if (isMobile) {
    return (
      <>
        {/* Barra superior compacta en móvil */}
        <header className="mobile-topbar" data-export-ignore="true">
          <button
            type="button"
            className="mobile-icon-btn"
            onClick={onOpenMenu}
            aria-label="Abrir menú de herramientas"
          >
            <IconMenu size={20} />
          </button>

          <div className="mobile-brand">
            <IconActionLogo size={20} />
            <span className="mobile-brand-name">
              {fileName || 'Action Workflow'}
            </span>
          </div>

          <div className="mobile-history-group">
            <button
              type="button"
              className="mobile-icon-btn"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Deshacer"
            >
              <IconUndo size={18} />
            </button>
            <button
              type="button"
              className="mobile-icon-btn"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Rehacer"
            >
              <IconRedo size={18} />
            </button>
          </div>
        </header>

        {/* Barra inferior en zona de pulgar para creación rápida */}
        <div
          className="mobile-dock"
          data-export-ignore="true"
          role="toolbar"
          aria-label="Acciones rápidas del lienzo"
        >
          <button
            type="button"
            className="mobile-dock-btn mobile-dock-btn--primary"
            onClick={onAddNode}
          >
            <IconCycle size={17} />
            <span>Ciclo</span>
          </button>
          <button
            type="button"
            className="mobile-dock-btn mobile-dock-btn--primary"
            onClick={onAddShape}
          >
            <IconShape size={17} />
            <span>Figura</span>
          </button>
          <button
            type="button"
            className="mobile-dock-btn"
            onClick={onFitView}
            aria-label="Ajustar vista al diagrama"
          >
            <IconFitView size={17} />
            <span>Ajustar</span>
          </button>
        </div>
      </>
    );
  }

  return (
    <div
      className="top-toolbar"
      data-export-ignore="true"
      role="toolbar"
      aria-label="Barra de acciones rápidas"
    >
      <div className="top-toolbar-group">
        <button
          type="button"
          className="top-toolbar-btn top-toolbar-btn--icon"
          onClick={onUndo}
          disabled={!canUndo}
          title="Deshacer (Ctrl+Z)"
          aria-label="Deshacer"
        >
          <IconUndo size={16} />
        </button>
        <button
          type="button"
          className="top-toolbar-btn top-toolbar-btn--icon"
          onClick={onRedo}
          disabled={!canRedo}
          title="Rehacer (Ctrl+Y / Ctrl+Shift+Z)"
          aria-label="Rehacer"
        >
          <IconRedo size={16} />
        </button>
      </div>

      <span className="top-toolbar-sep" aria-hidden="true" />

      <div className="top-toolbar-group">
        <button
          type="button"
          className="top-toolbar-btn top-toolbar-btn--primary"
          onClick={onAddNode}
          title="Añadir nuevo ciclo de compromiso"
        >
          <IconCycle size={16} />
          <span>Nuevo Ciclo</span>
        </button>
        <button
          type="button"
          className="top-toolbar-btn"
          onClick={onAddShape}
          title="Añadir nueva figura auxiliar"
        >
          <IconShape size={16} />
          <span>Figura</span>
        </button>
      </div>

      <span className="top-toolbar-sep" aria-hidden="true" />

      <button
        type="button"
        className="top-toolbar-btn top-toolbar-btn--icon"
        onClick={onFitView}
        title="Centrar y ajustar vista"
        aria-label="Centrar y ajustar vista"
      >
        <IconFitView size={16} />
      </button>

      {fileName && (
        <>
          <span className="top-toolbar-sep" aria-hidden="true" />
          <span className="top-toolbar-file" title={`Archivo actual: ${fileName}.json`}>
            {fileName}.json
          </span>
        </>
      )}
    </div>
  );
}
