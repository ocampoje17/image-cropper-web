import type { Lut3D } from './types'

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  // Clip-space quad; UV origin top-left to match canvas ImageBitmap upload with FLIP_Y
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAG_LUT = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 v_uv;
uniform sampler2D u_image;
uniform sampler3D u_lut;
uniform float u_amount;
uniform float u_lutSize;
out vec4 outColor;

vec3 sampleLut(vec3 c) {
  // map to texel centers
  float scale = (u_lutSize - 1.0) / u_lutSize;
  float offset = 0.5 / u_lutSize;
  vec3 uvw = c * scale + offset;
  return texture(u_lut, uvw).rgb;
}

void main() {
  vec4 src = texture(u_image, v_uv);
  vec3 graded = sampleLut(clamp(src.rgb, 0.0, 1.0));
  vec3 outRgb = mix(src.rgb, graded, u_amount);
  outColor = vec4(outRgb, src.a);
}
`

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)
  if (!sh) throw new Error('createShader failed')
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh)
    gl.deleteShader(sh)
    throw new Error(`Shader compile: ${log}`)
  }
  return sh
}

function link(gl: WebGL2RenderingContext, vs: WebGLShader, fs: WebGLShader) {
  const prog = gl.createProgram()
  if (!prog) throw new Error('createProgram failed')
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog)
    gl.deleteProgram(prog)
    throw new Error(`Program link: ${log}`)
  }
  return prog
}

export interface WebGL2LutContext {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  vao: WebGLVertexArrayObject
  imageTex: WebGLTexture
  lutTex: WebGLTexture
  destroy: () => void
}

export function createWebGL2LutContext(): WebGL2LutContext {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    alpha: true,
  })
  if (!gl) throw new Error('WebGL2 unavailable')

  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_LUT)
  const program = link(gl, vs, fs)
  gl.deleteShader(vs)
  gl.deleteShader(fs)

  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)
  const buf = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  )
  const loc = gl.getAttribLocation(program, 'a_pos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const imageTex = gl.createTexture()!
  const lutTex = gl.createTexture()!

  return {
    canvas,
    gl,
    program,
    vao,
    imageTex,
    lutTex,
    destroy: () => {
      gl.deleteTexture(imageTex)
      gl.deleteTexture(lutTex)
      gl.deleteVertexArray(vao)
      gl.deleteBuffer(buf)
      gl.deleteProgram(program)
    },
  }
}

function uploadImage(
  gl: WebGL2RenderingContext,
  tex: WebGLTexture,
  source: TexImageSource,
  w: number,
  h: number,
) {
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  // Flip so texture UV (0,0)=top-left matches HTML image orientation
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  void w
  void h
}

function uploadLut(gl: WebGL2RenderingContext, tex: WebGLTexture, lut: Lut3D) {
  const size = lut.size
  // RGBA8 for broader support
  const rgba = new Uint8Array(size * size * size * 4)
  for (let i = 0, j = 0; i < lut.data.length; i += 3, j += 4) {
    rgba[j] = Math.round(lut.data[i]! * 255)
    rgba[j + 1] = Math.round(lut.data[i + 1]! * 255)
    rgba[j + 2] = Math.round(lut.data[i + 2]! * 255)
    rgba[j + 3] = 255
  }
  gl.bindTexture(gl.TEXTURE_3D, tex)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.RGBA,
    size,
    size,
    size,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    rgba,
  )
}

/** Apply one LUT layer; reads from source canvas/image, writes to ctx.canvas */
export function webgl2ApplyLut(
  ctx: WebGL2LutContext,
  source: TexImageSource,
  width: number,
  height: number,
  lut: Lut3D,
  amount: number,
): HTMLCanvasElement {
  const { gl, canvas, program, vao, imageTex, lutTex } = ctx
  canvas.width = width
  canvas.height = height
  gl.viewport(0, 0, width, height)

  uploadImage(gl, imageTex, source, width, height)
  uploadLut(gl, lutTex, lut)

  gl.useProgram(program)
  gl.bindVertexArray(vao)

  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, imageTex)
  gl.uniform1i(gl.getUniformLocation(program, 'u_image'), 0)

  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_3D, lutTex)
  gl.uniform1i(gl.getUniformLocation(program, 'u_lut'), 1)

  gl.uniform1f(gl.getUniformLocation(program, 'u_amount'), amount)
  gl.uniform1f(gl.getUniformLocation(program, 'u_lutSize'), lut.size)

  gl.drawArrays(gl.TRIANGLES, 0, 6)
  return canvas
}

export function webgl2ApplyLutLayers(
  source: CanvasImageSource,
  width: number,
  height: number,
  layers: Array<{ lut: Lut3D; amount: number }>,
): HTMLCanvasElement {
  if (layers.length === 0) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const c2d = c.getContext('2d')!
    c2d.drawImage(source, 0, 0, width, height)
    return c
  }

  const ctx = createWebGL2LutContext()
  try {
    let current: TexImageSource = source as TexImageSource
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i]!
      webgl2ApplyLut(ctx, current, width, height, layer.lut, layer.amount)
      // copy result to 2d canvas for next pass input (WebGL canvas as source)
      if (i < layers.length - 1) {
        const tmp = document.createElement('canvas')
        tmp.width = width
        tmp.height = height
        tmp.getContext('2d')!.drawImage(ctx.canvas, 0, 0)
        current = tmp
      }
    }
    const out = document.createElement('canvas')
    out.width = width
    out.height = height
    out.getContext('2d')!.drawImage(ctx.canvas, 0, 0)
    return out
  } finally {
    ctx.destroy()
  }
}
