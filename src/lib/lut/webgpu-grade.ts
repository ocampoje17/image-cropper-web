import type { Lut3D } from './types'

const SHADER = /* wgsl */ `
struct Uniforms {
  amount: f32,
  lutSize: f32,
  _pad0: f32,
  _pad1: f32,
};

@group(0) @binding(0) var inputTex: texture_2d<f32>;
@group(0) @binding(1) var lutTex: texture_3d<f32>;
@group(0) @binding(2) var samp: sampler;
@group(0) @binding(3) var sampLut: sampler;
@group(0) @binding(4) var<uniform> uni: Uniforms;

struct VSOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VSOut {
  // full-screen triangle
  var positions = array<vec2f, 3>(
    vec2f(-1.0, -1.0),
    vec2f(3.0, -1.0),
    vec2f(-1.0, 3.0),
  );
  var out: VSOut;
  let p = positions[vi];
  out.pos = vec4f(p, 0.0, 1.0);
  out.uv = vec2f(p.x * 0.5 + 0.5, 1.0 - (p.y * 0.5 + 0.5));
  return out;
}

fn sample_lut(c: vec3f) -> vec3f {
  let size = uni.lutSize;
  let scale = (size - 1.0) / size;
  let offset = 0.5 / size;
  let uvw = clamp(c, vec3f(0.0), vec3f(1.0)) * scale + vec3f(offset);
  return textureSampleLevel(lutTex, sampLut, uvw, 0.0).rgb;
}

@fragment
fn fs_main(input: VSOut) -> @location(0) vec4f {
  let src = textureSampleLevel(inputTex, samp, input.uv, 0.0);
  let graded = sample_lut(src.rgb);
  let outRgb = mix(src.rgb, graded, uni.amount);
  return vec4f(outRgb, src.a);
}
`

let devicePromise: Promise<GPUDevice | null> | null = null

export async function getWebGPUDevice(): Promise<GPUDevice | null> {
  if (!devicePromise) {
    devicePromise = (async () => {
      if (!navigator.gpu) return null
      try {
        const adapter = await navigator.gpu.requestAdapter({
          powerPreference: 'high-performance',
        })
        if (!adapter) return null
        return await adapter.requestDevice()
      } catch {
        return null
      }
    })()
  }
  return devicePromise
}

function lutToRgba8(lut: Lut3D): Uint8Array {
  const n = lut.size * lut.size * lut.size
  const rgba = new Uint8Array(n * 4)
  for (let i = 0, j = 0; i < lut.data.length; i += 3, j += 4) {
    rgba[j] = Math.round(lut.data[i]! * 255)
    rgba[j + 1] = Math.round(lut.data[i + 1]! * 255)
    rgba[j + 2] = Math.round(lut.data[i + 2]! * 255)
    rgba[j + 3] = 255
  }
  return rgba
}

async function sourceToImageBitmap(
  source: CanvasImageSource,
  width: number,
  height: number,
): Promise<ImageBitmap> {
  if (
    typeof ImageBitmap !== 'undefined' &&
    source instanceof ImageBitmap &&
    source.width === width &&
    source.height === height
  ) {
    return source
  }
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  c.getContext('2d')!.drawImage(source, 0, 0, width, height)
  return createImageBitmap(c)
}

export async function webgpuApplyLutLayers(
  source: CanvasImageSource,
  width: number,
  height: number,
  layers: Array<{ lut: Lut3D; amount: number }>,
): Promise<HTMLCanvasElement | null> {
  const device = await getWebGPUDevice()
  if (!device) return null

  if (layers.length === 0) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    c.getContext('2d')!.drawImage(source, 0, 0, width, height)
    return c
  }

  try {
    const shaderModule = device.createShaderModule({ code: SHADER })
    const pipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: shaderModule, entryPoint: 'vs_main' },
      fragment: {
        module: shaderModule,
        entryPoint: 'fs_main',
        targets: [{ format: 'rgba8unorm' }],
      },
      primitive: { topology: 'triangle-list' },
    })

    const sampler = device.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
      addressModeW: 'clamp-to-edge',
    })

    let currentBitmap = await sourceToImageBitmap(source, width, height)
    let ownedBitmap = currentBitmap !== source

    for (const layer of layers) {
      const inputTex = device.createTexture({
        size: [width, height],
        format: 'rgba8unorm',
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.COPY_DST |
          GPUTextureUsage.RENDER_ATTACHMENT,
      })

      device.queue.copyExternalImageToTexture(
        { source: currentBitmap, flipY: false },
        { texture: inputTex },
        [width, height],
      )

      const size = layer.lut.size
      const lutTex = device.createTexture({
        size: [size, size, size],
        dimension: '3d',
        format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      })

      const rgba = lutToRgba8(layer.lut)
      const bytesPerRow = size * 4
      // bytesPerRow must be multiple of 256 for writeTexture
      const alignedBpr = Math.ceil(bytesPerRow / 256) * 256
      if (alignedBpr === bytesPerRow) {
        device.queue.writeTexture(
          { texture: lutTex },
          rgba,
          { bytesPerRow, rowsPerImage: size },
          [size, size, size],
        )
      } else {
        const padded = new Uint8Array(alignedBpr * size * size)
        for (let z = 0; z < size; z++) {
          for (let y = 0; y < size; y++) {
            const srcOff = ((z * size + y) * size) * 4
            const dstOff = (z * size + y) * alignedBpr
            padded.set(rgba.subarray(srcOff, srcOff + bytesPerRow), dstOff)
          }
        }
        device.queue.writeTexture(
          { texture: lutTex },
          padded,
          { bytesPerRow: alignedBpr, rowsPerImage: size },
          [size, size, size],
        )
      }

      const uniformBuf = device.createBuffer({
        size: 16,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      })
      device.queue.writeBuffer(
        uniformBuf,
        0,
        new Float32Array([layer.amount, size, 0, 0]),
      )

      const outTex = device.createTexture({
        size: [width, height],
        format: 'rgba8unorm',
        usage:
          GPUTextureUsage.RENDER_ATTACHMENT |
          GPUTextureUsage.COPY_SRC |
          GPUTextureUsage.TEXTURE_BINDING,
      })

      const bindGroup = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: inputTex.createView() },
          { binding: 1, resource: lutTex.createView({ dimension: '3d' }) },
          { binding: 2, resource: sampler },
          { binding: 3, resource: sampler },
          { binding: 4, resource: { buffer: uniformBuf } },
        ],
      })

      const encoder = device.createCommandEncoder()
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: outTex.createView(),
            clearValue: { r: 0, g: 0, b: 0, a: 0 },
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.draw(3)
      pass.end()

      // readback
      const bytesPerRowOut = Math.ceil((width * 4) / 256) * 256
      const bufSize = bytesPerRowOut * height
      const readBuf = device.createBuffer({
        size: bufSize,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      })
      encoder.copyTextureToBuffer(
        { texture: outTex },
        { buffer: readBuf, bytesPerRow: bytesPerRowOut, rowsPerImage: height },
        [width, height],
      )
      device.queue.submit([encoder.finish()])

      await readBuf.mapAsync(GPUMapMode.READ)
      const copy = new Uint8Array(readBuf.getMappedRange().slice(0))
      readBuf.unmap()

      const pixels = new Uint8ClampedArray(width * height * 4)
      for (let y = 0; y < height; y++) {
        const src = y * bytesPerRowOut
        const dst = y * width * 4
        pixels.set(copy.subarray(src, src + width * 4), dst)
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)

      inputTex.destroy()
      lutTex.destroy()
      outTex.destroy()
      uniformBuf.destroy()
      readBuf.destroy()

      if (ownedBitmap) {
        try {
          currentBitmap.close()
        } catch {
          /* ignore */
        }
      }
      currentBitmap = await createImageBitmap(canvas)
      ownedBitmap = true
    }

    const finalCanvas = document.createElement('canvas')
    finalCanvas.width = width
    finalCanvas.height = height
    finalCanvas.getContext('2d')!.drawImage(currentBitmap, 0, 0)
    if (ownedBitmap) {
      try {
        currentBitmap.close()
      } catch {
        /* ignore */
      }
    }
    return finalCanvas
  } catch {
    return null
  }
}
