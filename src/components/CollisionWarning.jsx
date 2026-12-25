const MAX_NAMES = 3;

// Live warning banner shown over the 2D/3D canvas while dragged furniture
// overlaps other items. Hidden when nothing collides.
function CollisionWarning({ collisions }) {
  const names = collisions?.names || [];
  if (!collisions || collisions.pairs.length === 0 || names.length === 0) return null;

  const shown = names.slice(0, MAX_NAMES);
  const hidden = names.length - shown.length;

  return (
    <div
      className="collision-hint"
      role="status"
      aria-live="polite"
      data-collision-count={names.length}
    >
      <span className="collision-hint-icon" aria-hidden="true">⚠️</span>
      <span className="collision-hint-text">
        <strong>
          Overlap with {shown.join(', ')}{hidden > 0 ? ` +${hidden} more` : ''}
        </strong>
        <span className="collision-hint-muted"> — move apart to clear</span>
      </span>
    </div>
  );
}

export default CollisionWarning;
