import { Application, Container, Sprite, RenderTexture } from "pixi.js";
import { KawaseBlurFilter } from "pixi-filters";
import { Player$ } from "./player";
import {
  coverScale,
  createTextureFromImageResource,
  loadImageAsResource,
} from "./utils";
import { KeyframeRenderer } from "./text-masking-renderer";

// @ts-expect-error globalThis is not typed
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

  const bgResource = await loadImageAsResource("/assets/bg.png");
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

  const positionBackground = () => {
    let newScale = coverScale(renderSprite.getLocalBounds(), app.screen);
    let offsetScale = 0.02 * 5;

    renderSprite.scale.set(newScale + offsetScale);
    renderSprite.position.set(app.screen.width / 2, app.screen.height / 2);
  };

  // Function to center the background
  const positionStuff = () => {
    positionBackground();
  };

  positionStuff();

  app.renderer.on("resize", positionStuff);

  // Create container for keyframe-animated objects
  const keyframeContainer = new Container({isRenderGroup: true});
  app.stage.addChild(keyframeContainer);

  // Initialize keyframe renderer
  const keyframeRenderer = new KeyframeRenderer(keyframeContainer);

  // Track elapsed time for animation
  let elapsedTime = keyframeRenderer.getStartTime();
  const animationDuration = keyframeRenderer.getDuration();
  const isLooping = true;

  // animate stuff
  app.ticker.add((ticker) => {
    positionStuff();

    // Update elapsed time
    elapsedTime += ticker.deltaMS / 1000;

    // Loop animation if enabled
    if (isLooping && elapsedTime > animationDuration) {
      elapsedTime = keyframeRenderer.getStartTime();
    }

    // Update keyframe renderer with current time
    keyframeRenderer.update(elapsedTime);

    app.renderer.render({ container: background, target: renderTexture });
  });
})();
