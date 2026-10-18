/**
 * Runs `cb` on the next animation frame, or after `fallbackMs` if frames are
 * paused (a hidden window or pane never delivers frames). Returns a cancel
 * function.
 */
export function nextFrame(cb: () => void, fallbackMs = 100): () => void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    cb();
  };
  const frame = requestAnimationFrame(run);
  const timer = setTimeout(run, fallbackMs);
  return () => {
    done = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}
