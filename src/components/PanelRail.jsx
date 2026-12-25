// Narrow vertical strip shown in place of a hidden side panel.
// Clicking it brings the panel back.
function PanelRail({ side, icon, label, onExpand }) {
  return (
    <div className={`panel-rail panel-rail-${side}`}>
      <button
        type="button"
        className="panel-rail-button"
        onClick={onExpand}
        title={`Show ${label.toLowerCase()}`}
        aria-label={`Show ${label.toLowerCase()}`}
      >
        <span className="panel-rail-chevron" aria-hidden="true">
          {side === 'left' ? '»' : '«'}
        </span>
        <span className="panel-rail-icon" aria-hidden="true">{icon}</span>
        <span className="panel-rail-label">{label}</span>
      </button>
    </div>
  );
}

export default PanelRail;
