import { Texture } from "pixi.js";

export function toFixed(num: number, places = 0) {
  return Math.round(num * 10 ** places) / 10 ** places;
}

type Point = {
  x: number;
  y: number;
};

type Dimension = {
  width: number;
  height: number;
};

export function resizeToCover(
  obj: Dimension,
  maxDimension: Dimension
): Dimension {
  // Calculate scaling factors for width and height
  const scale = Math.max(
    Math.ceil((maxDimension.width / obj.width) * 1e3) / 1e3,
    Math.ceil((maxDimension.height / obj.height) * 1e3) / 1e3
  );

  return {
    width: Math.ceil(obj.width * scale),
    height: Math.ceil(obj.height * scale),
  };
}

export function coverScale(obj: Dimension, maxDimension: Dimension) {
  return Math.max(
    maxDimension.width / obj.width,
    maxDimension.height / obj.height
  );
}

export function lerp(min: number, max: number, progress: number) {
  return min + (max - min) * progress;
}

export function center(
  container: Dimension,
  cursor: Point = { x: 0, y: 0 },
  scale: number = 1
) {
  let newX = container.width / 2 - cursor.x * scale;
  let newY = container.height / 2 - cursor.y * scale;

  return { x: newX, y: newY };
}

export function createTextureFromImageResource(
  resource: ImageBitmap,
  options?: ImageBitmapOptions & { fit?: boolean; skipCache?: boolean }
) {
  if (options?.fit && options?.resizeWidth && options?.resizeHeight) {
    let imageAspectRatio = resource.width / resource.height;
    let canvasAspectRatio = options.resizeWidth / options.resizeHeight;
    let drawWidth = options.resizeWidth,
      drawHeight = options.resizeHeight;
    let offsetX = 0,
      offsetY = 0;
    if (imageAspectRatio > canvasAspectRatio) {
      drawWidth = options.resizeHeight * imageAspectRatio;
      offsetX = (options.resizeWidth - drawWidth) / 2;
    } else {
      drawHeight = options.resizeWidth / imageAspectRatio;
      offsetY = (options.resizeHeight - drawHeight) / 2;
    }

    let canvas = new OffscreenCanvas(options.resizeWidth, options.resizeHeight);
    let ctx = canvas.getContext("2d");
    ctx!.drawImage(resource, offsetX, offsetY, drawWidth, drawHeight);

    return Texture.from(
      {
        resource: canvas.transferToImageBitmap(),
      },
      options?.skipCache
    );
  } else {
    return Texture.from({
      resource,
    });
  }
}

export async function loadImageAsResource(dataOrUrl: string) {
  let blob = await fetch(
    dataOrUrl.startsWith("data:") ? dataOrUrl : dataOrUrl
  ).then((res) => res.blob());
  return createImageBitmap(blob);
}