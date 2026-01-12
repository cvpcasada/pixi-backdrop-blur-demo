import {
  Application,
  Sprite,
  Texture,
  RenderTexture,
  Rectangle,
} from "pixi.js";
import { BackdropBlurFilter, KawaseBlurFilter } from "pixi-filters";
import { Player$ } from "./player";

window.Player$ = Player$;

(async () => {
  // Create a new application
  const app = new Application();

  // @ts-expect-error globalThis.__PIXI_APP__ = app;
  globalThis.__PIXI_APP__ = app;

  // Initialize the application
  await app.init({
    background: "red",
    resizeTo: window,
    autoDensity: true,
    useBackBuffer: true,
    resolution: window.devicePixelRatio,
  });

  // Append the application canvas to the document body
  document.getElementById("pixi-container")!.appendChild(app.canvas);

  // Load the background texture
  // const bgTexture = await Assets.load<Texture>("/assets/bg.jpeg");

  const bgResource = await loadImageAsResource("/assets/bg.jpeg");
  const bgTexture = createTextureFromImageResource(bgResource, {
    fit: true,
  });

  // Create and setup background sprite
  const background = new Sprite(bgTexture);
  let sc = coverScale(background.getLocalBounds(), app.screen);
  let bWidth = background.getLocalBounds().width * sc;
  let bHeight = background.getLocalBounds().height * sc;
  background.setSize(bWidth, bHeight);

  const kawase = new KawaseBlurFilter({
    strength: 0,
    quality: 8,
  });
  kawase.resolution = app.renderer.resolution;

  const renderTexture = RenderTexture.create({
    width: bWidth,
    height: bHeight,
    resolution: app.renderer.resolution,
  });

  app.renderer.render({ container: background, target: renderTexture });

  const renderSprite = new Sprite(renderTexture);
  renderSprite.anchor.set(0.5);
  app.stage.addChild(renderSprite);
  // renderSprite.cacheAsTexture(true);
  renderSprite.filters = [kawase];
  // app.stage.addChild(background);

  // Apply backdrop blur filter to the rendered sprite instead
  const backdropBlur = new BackdropBlurFilter({
    quality: 15,
    antialias: true,
    resolution: "inherit",
    strength: 80,
  });

  // Create a white semi-transparent square
  const square = new Sprite(Texture.WHITE);
  square.setSize(300, 300);
  // Center the square's anchor point
  square.alpha = 0.05;
  // square.tint = 0x0000;
  square.anchor.set(0.5); // Half of width/height to center the anchor

  square.filterArea = new Rectangle(
    -square.width / 2,
    -square.height / 2,
    square.width,
    square.height
  );

  square.filters = [backdropBlur];

  // Add the square to the stage
  app.stage.addChild(square);

  // const backgroundScale = () => {
  //   let backgroundBounds = background.getLocalBounds();
  //   return coverScale(backgroundBounds, app.screen);
  // };

  const positionBackground = () => {
    let newScale = coverScale(renderSprite.getLocalBounds(), app.screen);
    let offsetScale = 0.02 * 5;
    // let offsetScale = 0.005 * kawase.strength;

    renderSprite.scale.set(newScale + offsetScale);
    renderSprite.position.set(app.screen.width / 2, app.screen.height / 2);

    // let pos = center(
    //   app.screen,
    //   center({ width: bWidth * newScale, height: bHeight * newScale })
    // );
    // background.pivot.set(-pos.x, -pos.y);

    // let offset = 0.005 * kawase.strength;
    // let scale = backgroundScale() + offset;
    // bgContainerContainer.scale.set(scale);

    // let pos = center(app.screen, center(bgContainerContainer));
    // bgContainerContainer.pivot.set(-pos.x, -pos.y);

    // bgContainer.pivot.set(
    //   app.screen.width / 2,
    //   app.screen.height / 2,
    // )
    // background.pivot.set(
    //   app.screen.width / 2,
    //   app.screen.height / 2,
    // )
    // background.anchor.set(0.5);
    // bgContainer.updateTransform({
    //   x: app.screen.width / 2,
    //   y: app.screen.height / 2,
    //   scaleX: scale,
    //   scaleY: scale,
    // });
    // bgContainer.setSize(app.screen.width, app.screen.height);
  };

  positionBackground();
  // bgContainer.cacheAsTexture(true);

  // Function to center the background
  const positionStuff = () => {
    positionBackground();
    square.position.set(app.screen.width / 2, app.screen.height / 2);
  };

  positionStuff();

  app.renderer.on("resize", positionStuff);

  // Listen for animate update
  app.ticker.add((time) => {
    kawase.strength = 5 * Math.abs(Math.sin(time.lastTime / 2000));

    positionStuff();

    app.renderer.render({ container: background, target: renderTexture });
    // background.updateCacheTexture();
  });
})();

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

function toFixed(num: number, places = 0) {
  return Math.round(num * 10 ** places) / 10 ** places;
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
