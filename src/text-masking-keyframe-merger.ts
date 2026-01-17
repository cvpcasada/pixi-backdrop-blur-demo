/**
 * Data structure for rotated bounding boxes from OCR/text detection
 */
export interface TextBoundingBox {
  x: number;
  y: number;
  xDirX: number;
  xDirY: number;
  yDirX: number;
  yDirY: number;
  probability: number;
  utf8Text: string;
}

export interface KeyframeEntry {
  time: number;
  tracking_result: TextBoundingBox[];
}

/**
 * Check if two rotated rectangles overlap using the Separating Axis Theorem (SAT)
 */
function doBoxesOverlap(box1: TextBoundingBox, box2: TextBoundingBox): boolean {
  const getCorners = (box: TextBoundingBox) => [
    { x: box.x, y: box.y },
    { x: box.x + box.xDirX, y: box.y + box.xDirY },
    { x: box.x + box.xDirX + box.yDirX, y: box.y + box.xDirY + box.yDirY },
    { x: box.x + box.yDirX, y: box.y + box.yDirY },
  ];

  const getAxes = (corners: { x: number; y: number }[]) => {
    const axes = [];
    for (let i = 0; i < corners.length; i++) {
      const p1 = corners[i];
      const p2 = corners[(i + 1) % corners.length];
      const edge = { x: p2.x - p1.x, y: p2.y - p1.y };
      // Perpendicular axis
      axes.push({ x: -edge.y, y: edge.x });
    }
    return axes;
  };

  const projectBox = (
    box: TextBoundingBox,
    axis: { x: number; y: number }
  ) => {
    const corners = getCorners(box);
    let min = corners[0].x * axis.x + corners[0].y * axis.y;
    let max = min;
    for (const corner of corners) {
      const proj = corner.x * axis.x + corner.y * axis.y;
      min = Math.min(min, proj);
      max = Math.max(max, proj);
    }
    return { min, max };
  };

  const axes1 = getAxes(getCorners(box1));
  const axes2 = getAxes(getCorners(box2));

  for (const axis of [...axes1, ...axes2]) {
    const proj1 = projectBox(box1, axis);
    const proj2 = projectBox(box2, axis);
    if (proj1.max < proj2.min || proj2.max < proj1.min) {
      return false;
    }
  }

  return true;
}

/**
 * Merge two overlapping TextBoundingBoxes into one
 */
function mergeBoxes(box1: TextBoundingBox, box2: TextBoundingBox): TextBoundingBox {
  const getCorners = (box: TextBoundingBox) => [
    { x: box.x, y: box.y },
    { x: box.x + box.xDirX, y: box.y + box.xDirY },
    { x: box.x + box.xDirX + box.yDirX, y: box.y + box.xDirY + box.yDirY },
    { x: box.x + box.yDirX, y: box.y + box.yDirY },
  ];

  // Get all corners from both boxes
  const allCorners = [...getCorners(box1), ...getCorners(box2)];

  // Find bounding box in AABB space
  let minX = allCorners[0].x;
  let minY = allCorners[0].y;
  let maxX = allCorners[0].x;
  let maxY = allCorners[0].y;

  for (const corner of allCorners) {
    minX = Math.min(minX, corner.x);
    maxX = Math.max(maxX, corner.x);
    minY = Math.min(minY, corner.y);
    maxY = Math.max(maxY, corner.y);
  }

  // Calculate dimensions
  const width = maxX - minX;
  const height = maxY - minY;

  return {
    x: minX,
    y: minY,
    xDirX: width,
    xDirY: 0,
    yDirX: 0,
    yDirY: height,
    probability: Math.max(box1.probability, box2.probability),
    utf8Text: box1.utf8Text + "_" + box2.utf8Text,
  };
}

/**
 * Merge tracking results by combining overlapping boxes
 */
function mergeTrackingResults(results: TextBoundingBox[]): TextBoundingBox[] {
  if (results.length === 0) return [];
  if (results.length === 1) return results;

  const merged: TextBoundingBox[] = [];
  const used = new Set<number>();

  for (let i = 0; i < results.length; i++) {
    if (used.has(i)) continue;

    let current = results[i];
    used.add(i);

    for (let j = i + 1; j < results.length; j++) {
      if (used.has(j)) continue;

      if (doBoxesOverlap(current, results[j])) {
        current = mergeBoxes(current, results[j]);
        used.add(j);
      }
    }

    merged.push(current);
  }

  return merged;
}

/**
 * Merge multiple KeyframeEntry lists into a single sorted list
 * - Uses multi-way merge (like merge sort) to avoid final sort step
 * - Entries with the same time have their tracking_results concatenated
 * - Overlapping tracking_results within each time are merged together
 * - O(n) time complexity where n is total number of entries
 */
export function mergeKeyframeEntries(
  entryLists: KeyframeEntry[][]
): KeyframeEntry[] {
  // Track current index for each input list
  const indices = new Array(entryLists.length).fill(0);
  const result: KeyframeEntry[] = [];

  while (true) {
    // Find the minimum time among all current positions
    let minTime: number | null = null;

    for (let i = 0; i < entryLists.length; i++) {
      if (indices[i] < entryLists[i].length) {
        const time = entryLists[i][indices[i]].time;
        if (minTime === null || time < minTime) {
          minTime = time;
        }
      }
    }

    // If no more entries in any list, we're done
    if (minTime === null) break;

    // Collect all tracking_results at this time from all lists
    const trackingResults: TextBoundingBox[] = [];
    for (let i = 0; i < entryLists.length; i++) {
      while (
        indices[i] < entryLists[i].length &&
        entryLists[i][indices[i]].time === minTime
      ) {
        trackingResults.push(...entryLists[i][indices[i]].tracking_result);
        indices[i]++;
      }
    }

    // Merge overlapping boxes and add to result
    result.push({
      time: minTime,
      tracking_result: mergeTrackingResults(trackingResults),
    });
  }

  return result;
}
