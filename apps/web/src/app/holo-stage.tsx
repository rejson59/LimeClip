/**
 * Backdrop behind the hero app window: the buffer's memory.
 *
 * The window is the newest frame; behind it sit its previous frames as
 * fading echoes (same silhouette, slightly rotated and stepped down-left),
 * plus a soft projector bloom. Purely decorative, never interactive.
 */
export function HoloStage() {
  return (
    <div className="holo-stage" aria-hidden="true">
      <span className="stage-bloom" />
      <span className="stage-echo stage-echo-3" />
      <span className="stage-echo stage-echo-2" />
      <span className="stage-echo stage-echo-1" />
      <span className="stage-rule" />
    </div>
  );
}
