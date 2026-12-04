export const COMPACT_TREE_HEIGHT = 216;

// World-space dimensions stay fixed when the canvas resizes. Zoom controls their apparent size.
export const TREE_METRICS = {
  fontSize: 13,
  nodeHeight: 26,
  nodeMinWidth: 54,
  disclosureWidth: 14,
  labelPadding: 12,
  hitTargetSize: 44,
  markerSize: 12,
  markerGap: 4,
  disclosureTargetWidth: 28,
  nodeHitPadding: 4,
  rowSpacing: 44,
  columnSpacing: 112,
  minEdgeWidth: 2,
  maxEdgeWidth: 20,
  edgeFrequencyExponent: 0.7,
} as const;

// A small floor keeps rare moves visible; the curve separates sidelines from main lines.
export function treeEdgeWidth(frequency: number) {
  return (
    TREE_METRICS.minEdgeWidth +
    Math.pow(Math.min(1, frequency), TREE_METRICS.edgeFrequencyExponent) *
      (TREE_METRICS.maxEdgeWidth - TREE_METRICS.minEdgeWidth)
  );
}

function treeNodeWidth(label = 'Start') {
  const textWidth =
    label.length * TREE_METRICS.fontSize * 0.62 +
    TREE_METRICS.labelPadding +
    TREE_METRICS.disclosureWidth;

  return Math.ceil(Math.max(TREE_METRICS.nodeMinWidth, textWidth) / 2) * 2;
}

// Labels and frames share the layout center; reserve clearance for the inset disclosure.
export function treeNodeGeometry(label?: string) {
  const width = treeNodeWidth(label);

  return {
    width,
    left: -width / 2,
    right: width / 2,
    disclosureX: width / 2 - TREE_METRICS.disclosureWidth,
    markerX: width / 2 + TREE_METRICS.markerGap,
  };
}

// Conservative bounds keep hit targets and camera framing stable through branch/status changes.
export function treeNodeHitBox(label?: string) {
  const face = treeNodeGeometry(label);

  return {
    x: face.left - TREE_METRICS.nodeHitPadding,
    y: -TREE_METRICS.hitTargetSize / 2,
    width:
      face.width +
      TREE_METRICS.nodeHitPadding +
      Math.max(
        TREE_METRICS.disclosureTargetWidth - TREE_METRICS.disclosureWidth,
        TREE_METRICS.markerGap + TREE_METRICS.markerSize,
      ),
    height: TREE_METRICS.hitTargetSize,
  };
}
