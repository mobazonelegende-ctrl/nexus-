export const RIGHT_RAIL_WIDTH = 280;
export const RIGHT_RAIL_EDGE_GAP = 24;
export const RIGHT_RAIL_BREAKPOINT = 1200;
export const FEED_MAX_WIDTH = 700;

export function getFeedRightRailGap(viewportWidth: number) {
  return Math.max(24, Math.min(150, viewportWidth * 0.06));
}
