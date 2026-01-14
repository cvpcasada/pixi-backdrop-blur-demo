import { Graphics, Rectangle } from "pixi.js";
import data from "./data.json";

/**
 * Data structure for rotated bounding boxes from OCR/text detection
 */
interface TextBoundingBox {
  x: number;
  y: number;
  xDirX: number;
  xDirY: number;
  yDirX: number;
  yDirY: number;
  probability: number;
  utf8Text: string;
}

/**
 * Creates a Graphics object with all rotated rectangles from the data.json file.
 * Each rectangle is rendered as a white filled polygon using the direction vectors
 * (xDirX, xDirY, yDirX, yDirY) that define the bounding box corners.
 *
 * The direction vectors represent:
 * - xDir: X-axis direction and magnitude (width)
 * - yDir: Y-axis direction and magnitude (height)
 *
 * @returns A Pixi.js Graphics object containing all rectangles
 */
export function createRectanglesGraphics(): Graphics {
  const graphics = new Graphics();

  // Iterate through all text bounding boxes
  const dataArray = data as TextBoundingBox[];
  for (const box of dataArray) {
    // Calculate the four corners of the rotated rectangle
    // Starting from (x, y) and using direction vectors as edges
    const corners = [
      // Top-left corner (origin)
      { x: box.x, y: box.y },
      // Top-right corner (origin + xDir)
      { x: box.x + box.xDirX, y: box.y + box.xDirY },
      // Bottom-right corner (origin + xDir + yDir)
      {
        x: box.x + box.xDirX + box.yDirX,
        y: box.y + box.xDirY + box.yDirY,
      },
      // Bottom-left corner (origin + yDir)
      { x: box.x + box.yDirX, y: box.y + box.yDirY },
    ];

    // Flatten corners to array format [x1, y1, x2, y2, ...]
    const polygonPoints: number[] = [];
    for (const corner of corners) {
      polygonPoints.push(corner.x, corner.y);
    }

    // Set fill color to white and draw the polygon
    graphics.fill({ color: 0xffffff, alpha: 0.1 }); // White fill
    graphics.poly(polygonPoints);
  }


  // Calculate bounding box from all rectangles
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of dataArray) {
    const corners = [
      box.x,
      box.y,
      box.x + box.xDirX,
      box.y + box.xDirY,
      box.x + box.xDirX + box.yDirX,
      box.y + box.xDirY + box.yDirY,
      box.x + box.yDirX,
      box.y + box.yDirY,
    ];

    for (let i = 0; i < corners.length; i += 2) {
      minX = Math.min(minX, corners[i]);
      maxX = Math.max(maxX, corners[i]);
      minY = Math.min(minY, corners[i + 1]);
      maxY = Math.max(maxY, corners[i + 1]);
    }
  }

  // note to self, we should probably clamp this to canvas size
  graphics.filterArea = new Rectangle(
    minX,
    minY,
    maxX - minX,
    maxY - minY
  );

  return graphics;
}
