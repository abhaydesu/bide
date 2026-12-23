interface Size { width: number; height: number }
interface Box extends Size { left: number; top: number }

const GAP = 8;

/** Above the button and centered on it, unless the edge of the window is in the way. */
export function placeTip(button: Box, tip: Size, view: Size) {
  const middle = button.left + button.width / 2 - tip.width / 2;
  const above = button.top - tip.height - GAP;
  return {
    left: Math.max(GAP, Math.min(middle, view.width - tip.width - GAP)),
    top: above >= GAP ? above : button.top + button.height + GAP,
  };
}
