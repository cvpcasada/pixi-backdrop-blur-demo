import { Filter, GpuProgram, GlProgram, Texture, TexturePool, Point } from "pixi.js";

// Default vertex shader (GLSL)
const glVertex = `in vec2 aPosition;
out vec2 vTextureCoord;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition( void )
{
    vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
    
    position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0*uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;

    return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord( void )
{
    return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void)
{
    gl_Position = filterVertexPosition();
    vTextureCoord = filterTextureCoord();
}
`;

// Default vertex shader (WGSL)
const wgslVertex = `struct GlobalFilterUniforms {
  uInputSize:vec4<f32>,
  uInputPixel:vec4<f32>,
  uInputClamp:vec4<f32>,
  uOutputFrame:vec4<f32>,
  uGlobalFrame:vec4<f32>,
  uOutputTexture:vec4<f32>,
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;

struct VSOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv : vec2<f32>
  };

fn filterVertexPosition(aPosition:vec2<f32>) -> vec4<f32>
{
    var position = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;

    position.x = position.x * (2.0 / gfu.uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0*gfu.uOutputTexture.z / gfu.uOutputTexture.y) - gfu.uOutputTexture.z;

    return vec4(position, 0.0, 1.0);
}

fn filterTextureCoord( aPosition:vec2<f32> ) -> vec2<f32>
{
    return aPosition * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
}

@vertex
fn mainVertex(
  @location(0) aPosition : vec2<f32>, 
) -> VSOutput {
  return VSOutput(
   filterVertexPosition(aPosition),
   filterTextureCoord(aPosition)
  );
}`;

// Pixelate fragment shader (GLSL)
const glPixelateFragment = `precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;

uniform vec2 uSize;
uniform sampler2D uTexture;
uniform vec4 uInputSize;

vec2 mapCoord( vec2 coord )
{
    coord *= uInputSize.xy;
    coord += uInputSize.zw;

    return coord;
}

vec2 unmapCoord( vec2 coord )
{
    coord -= uInputSize.zw;
    coord /= uInputSize.xy;

    return coord;
}

vec2 pixelate(vec2 coord, vec2 size)
{
    return floor( coord / size ) * size;
}

void main(void)
{
    vec2 coord = mapCoord(vTextureCoord);
    coord = pixelate(coord, uSize);
    coord = unmapCoord(coord);
    finalColor = texture(uTexture, coord);
}
`;

// Pixelate fragment shader (WGSL)
const wgslPixelateFragment = `struct PixelateUniforms {
  uSize:vec2<f32>,
};

struct GlobalFilterUniforms {
  uInputSize:vec4<f32>,
  uInputPixel:vec4<f32>,
  uInputClamp:vec4<f32>,
  uOutputFrame:vec4<f32>,
  uGlobalFrame:vec4<f32>,
  uOutputTexture:vec4<f32>,
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;

@group(0) @binding(1) var uTexture: texture_2d<f32>; 
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> pixelateUniforms : PixelateUniforms;

@fragment
fn mainFragment(
  @location(0) uv: vec2<f32>,
  @builtin(position) position: vec4<f32>
) -> @location(0) vec4<f32> {
  let pixelSize: vec2<f32> = pixelateUniforms.uSize;
  let coord: vec2<f32> = mapCoord(uv);

  var pixCoord: vec2<f32> = pixelate(coord, pixelSize);
  pixCoord = unmapCoord(pixCoord);

  return textureSample(uTexture, uSampler, pixCoord);
}

fn mapCoord(coord: vec2<f32> ) -> vec2<f32>
{
  var mappedCoord: vec2<f32> = coord;
  mappedCoord *= gfu.uInputSize.xy;
  mappedCoord += gfu.uOutputFrame.xy;
  return mappedCoord;
}

fn unmapCoord(coord: vec2<f32> ) -> vec2<f32>
{
  var mappedCoord: vec2<f32> = coord;
  mappedCoord -= gfu.uOutputFrame.xy;
  mappedCoord /= gfu.uInputSize.xy;
  return mappedCoord;
}

fn pixelate(coord: vec2<f32>, size: vec2<f32>) -> vec2<f32>
{
  return floor( coord / size ) * size;
}
`;

// Blend fragment shader (GLSL) - composites pixelated background with front
const glBlendFragment = `precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform sampler2D uBackground;

void main(void){
    vec4 front = texture(uTexture, vTextureCoord);
    vec4 back = texture(uBackground, vTextureCoord);

    if (front.a == 0.0) {
        discard;
    }
    
    vec3 color = mix(back.rgb, front.rgb / front.a, front.a);

    finalColor = vec4(color, 1.0);
}`;

// Blend fragment shader (WGSL)
const wgslBlendFragment = `@group(0) @binding(1) var uTexture: texture_2d<f32>; 
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var uBackground: texture_2d<f32>; 

@fragment
fn mainFragment(
    @builtin(position) position: vec4<f32>,
    @location(0) uv : vec2<f32>
) -> @location(0) vec4<f32> {
    var front: vec4<f32> = textureSample(uTexture, uSampler, uv);
    var back: vec4<f32> = textureSample(uBackground, uSampler, uv);
    
    if (front.a == 0.0) {
        discard;
    }

    var color: vec3<f32> = mix(back.rgb, front.rgb / front.a, front.a);

    return vec4<f32>(color, 1.0);
}`;

export interface BackdropPixelateFilterOptions {
  /**
   * The size of the pixels (width/height or [width, height])
   * @default 16
   */
  size?: number | [number, number] | Point;
}

/**
 * A backdrop filter that pixelates the content behind the filtered object.
 * Similar to BackdropBlurFilter but applies a pixelation effect instead of blur.
 */
export class BackdropPixelateFilter extends Filter {
  private _pixelatePass: Filter;
  private _blendPass: Filter;

  /**
   * @param options - The options for the pixelate filter
   */
  constructor(options: BackdropPixelateFilterOptions = {}) {
    super({
      // We don't actually render anything in the base filter
      // All rendering is done through the passes
      gpuProgram: GpuProgram.from({
        vertex: {
          source: wgslVertex,
          entryPoint: "mainVertex",
        },
        fragment: {
          source: wgslPixelateFragment,
          entryPoint: "mainFragment",
        },
      }),
      glProgram: GlProgram.from({
        vertex: glVertex,
        fragment: glPixelateFragment,
        name: "backdrop-pixelate-filter",
      }),
      resources: {
        pixelateUniforms: {
          uSize: { value: new Float32Array(2), type: "vec2<f32>" },
        },
      },
    });

    this.blendRequired = true;
    this.padding = 0;

    // Pixelate pass - applies pixelation to the background
    this._pixelatePass = new Filter({
      gpuProgram: GpuProgram.from({
        vertex: {
          source: wgslVertex,
          entryPoint: "mainVertex",
        },
        fragment: {
          source: wgslPixelateFragment,
          entryPoint: "mainFragment",
        },
      }),
      glProgram: GlProgram.from({
        vertex: glVertex,
        fragment: glPixelateFragment,
        name: "pixelate-pass",
      }),
      resources: {
        pixelateUniforms: {
          uSize: { value: new Float32Array(2), type: "vec2<f32>" },
        },
      },
    });

    // Blend pass - composites pixelated background with front
    this._blendPass = new Filter({
      gpuProgram: GpuProgram.from({
        vertex: {
          source: wgslVertex,
          entryPoint: "mainVertex",
        },
        fragment: {
          source: wgslBlendFragment,
          entryPoint: "mainFragment",
        },
      }),
      glProgram: GlProgram.from({
        vertex: glVertex,
        fragment: glBlendFragment,
        name: "backdrop-blend-pass",
      }),
      resources: {
        uBackground: Texture.EMPTY,
      },
    });

    // Set default size
    this.size = options.size ?? 16;
  }

  /**
   * Override apply to implement the backdrop pixelate effect
   */
  apply(
    filterManager: Parameters<Filter["apply"]>[0],
    input: Parameters<Filter["apply"]>[1],
    output: Parameters<Filter["apply"]>[2],
    clearMode: Parameters<Filter["apply"]>[3]
  ): void {
    // Get the background texture from the filter manager
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const backTexture = (filterManager as any)._activeFilterData.backTexture;

    // Get a temporary texture for the pixelated background
    const pixelatedBackground = TexturePool.getSameSizeTexture(input);

    // Apply pixelation to the background
    this._pixelatePass.apply(filterManager, backTexture, pixelatedBackground, true);

    // Set the pixelated background as the blend source
    this._blendPass.resources.uBackground = pixelatedBackground.source;

    // Blend the front (input) with the pixelated background
    this._blendPass.apply(filterManager, input, output, clearMode);

    // Return the temporary texture to the pool
    TexturePool.returnTexture(pixelatedBackground);
  }

  /**
   * Update padding - backdrop filters don't need padding
   */
  updatePadding(): void {
    this.padding = 0;
  }

  /**
   * The size of the pixels
   * @default [16, 16]
   */
  get size(): Float32Array {
    return this._pixelatePass.resources.pixelateUniforms.uniforms.uSize;
  }

  set size(value: number | [number, number] | Point | Float32Array) {
    if (value instanceof Point) {
      this.sizeX = value.x;
      this.sizeY = value.y;
    } else if (Array.isArray(value)) {
      this._pixelatePass.resources.pixelateUniforms.uniforms.uSize[0] = value[0];
      this._pixelatePass.resources.pixelateUniforms.uniforms.uSize[1] = value[1];
    } else if (typeof value === "number") {
      this.sizeX = value;
      this.sizeY = value;
    }
  }

  /**
   * The size of the pixels on the x axis
   * @default 16
   */
  get sizeX(): number {
    return this._pixelatePass.resources.pixelateUniforms.uniforms.uSize[0];
  }

  set sizeX(value: number) {
    this._pixelatePass.resources.pixelateUniforms.uniforms.uSize[0] = value;
  }

  /**
   * The size of the pixels on the y axis
   * @default 16
   */
  get sizeY(): number {
    return this._pixelatePass.resources.pixelateUniforms.uniforms.uSize[1];
  }

  set sizeY(value: number) {
    this._pixelatePass.resources.pixelateUniforms.uniforms.uSize[1] = value;
  }
}
