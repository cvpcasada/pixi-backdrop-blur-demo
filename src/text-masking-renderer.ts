import { Container, Graphics, Rectangle } from "pixi.js";
import keyframeData from "./data2.json";
import { BackdropPixelateFilter } from "./backdrop-pixelate-filter";
import memo from "memoize-one";
import { mergeKeyframeEntries } from "./text-masking-keyframe-merger";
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

interface KeyframeEntry {
  time: number;
  tracking_result: TextBoundingBox[];
}

/**
 * Draw a rotated rectangle from a TextBoundingBox
 */
function drawBoxToGraphics(graphics: Graphics, box: TextBoundingBox): void {
  // Calculate the four corners of the rotated rectangle
  const corners = [
    { x: box.x, y: box.y },
    { x: box.x + box.xDirX, y: box.y + box.xDirY },
    { x: box.x + box.xDirX + box.yDirX, y: box.y + box.xDirY + box.yDirY },
    { x: box.x + box.yDirX, y: box.y + box.yDirY },
  ];

  // Flatten corners to array format
  const polygonPoints: number[] = [];
  for (const corner of corners) {
    polygonPoints.push(corner.x, corner.y);
  }

  graphics.poly(polygonPoints);
  graphics.fill({ color: 0x000000, alpha: 0.01 });
}

/**
 * KeyframeRenderer displays the current keyframe's graphics.
 * When a new keyframe becomes active, the graphics are cleared and redrawn.
 */
export class KeyframeRenderer {
  private container: Container;
  private keyframes: KeyframeEntry[];
  private graphics: Graphics;
  private filter: BackdropPixelateFilter;

  constructor(container: Container) {
    this.container = container;
    this.keyframes = mergeKeyframeEntries([keyframeData as KeyframeEntry[]]);

    // Create a single graphics object for rendering
    this.graphics = new Graphics();
    this.container.addChild(this.graphics);

    this.filter = new BackdropPixelateFilter({
      size: 8,
    });
    this.filter.resolution = "inherit";

    this.container.filters = [this.filter];
    // this.updateFilterArea();
  }

  /**
   * Get the keyframe index that should be active at a given time
   */
  private getKeyframeIndexForTime(time: number): number {
    for (let i = this.keyframes.length - 1; i >= 0; i--) {
      if (time >= this.keyframes[i].time) {
        return i;
      }
    }
    return -1; // Before first keyframe
  }

  /**
   * Update the renderer with the current time
   */
  update(time: number): void {
    const keyframeIndex = this.getKeyframeIndexForTime(time);

    // Before first keyframe - nothing to render
    if (keyframeIndex < 0) {
      this.graphics.clear();
      this.draw.clear();
      return;
    }

    // Only redraw if we've moved to a new keyframe
    this.draw(keyframeIndex);
  }

  draw = memo((keyframeIndex: number) => {
    this.graphics.clear();

    const keyframe = this.keyframes[keyframeIndex];

    // Draw all boxes for the current keyframe
    for (const box of keyframe.tracking_result) {
      drawBoxToGraphics(this.graphics, box);
    }
  });

  private filterBounds = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };

  private updateFilterArea(): void {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const kf of this.keyframes) {
      for (const box of kf.tracking_result) {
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
    }

    // if this.filterBounds is different from the new bounds, update the filter area
    if (
      this.filterBounds.minX !== minX ||
      this.filterBounds.minY !== minY ||
      this.filterBounds.maxX !== maxX ||
      this.filterBounds.maxY !== maxY
    ) {
      this.filterBounds = {
        minX,
        minY,
        maxX,
        maxY,
      };

      console.log("filter bounds changed", this.filterBounds);

      this.container.filterArea = new Rectangle(
        minX,
        minY,
        maxX - minX + 20,
        maxY - minY + 20
      );
    }
  }

  /**
   * Get the total duration of the animation (time of last keyframe)
   */
  getDuration(): number {
    if (this.keyframes.length === 0) return 0;
    return this.keyframes[this.keyframes.length - 1].time;
  }

  /**
   * Get the start time of the animation (time of first keyframe)
   */
  getStartTime(): number {
    if (this.keyframes.length === 0) return 0;
    return this.keyframes[0].time;
  }

  /**
   * Clean up all resources
   */
  destroy(): void {
    this.container.removeChild(this.graphics);
    this.graphics.destroy();
  }
}
