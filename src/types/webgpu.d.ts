/** Minimal WebGPU typings used by the LUT pipeline (full @webgpu/types optional). */
interface GPU {
  requestAdapter(options?: GPURequestAdapterOptions): Promise<GPUAdapter | null>
  getPreferredCanvasFormat(): GPUTextureFormat
}

interface GPURequestAdapterOptions {
  powerPreference?: 'low-power' | 'high-performance'
  forceFallbackAdapter?: boolean
}

interface GPUAdapter {
  requestDevice(descriptor?: GPUDeviceDescriptor): Promise<GPUDevice>
  readonly features: GPUSupportedFeatures
  readonly limits: GPUSupportedLimits
}

interface GPUSupportedFeatures {
  has(feature: string): boolean
}

interface GPUSupportedLimits {
  readonly maxTextureDimension2D: number
  readonly maxTextureDimension3D: number
  readonly maxBufferSize: number
}

interface GPUDeviceDescriptor {
  requiredFeatures?: string[]
  requiredLimits?: Record<string, number>
  label?: string
}

interface GPUDevice extends EventTarget {
  readonly queue: GPUQueue
  readonly lost: Promise<GPUDeviceLostInfo>
  createShaderModule(descriptor: GPUShaderModuleDescriptor): GPUShaderModule
  createBindGroupLayout(descriptor: GPUBindGroupLayoutDescriptor): GPUBindGroupLayout
  createPipelineLayout(descriptor: GPUPipelineLayoutDescriptor): GPUPipelineLayout
  createRenderPipeline(descriptor: GPURenderPipelineDescriptor): GPURenderPipeline
  createComputePipeline(descriptor: GPUComputePipelineDescriptor): GPUComputePipeline
  createBindGroup(descriptor: GPUBindGroupDescriptor): GPUBindGroup
  createBuffer(descriptor: GPUBufferDescriptor): GPUBuffer
  createTexture(descriptor: GPUTextureDescriptor): GPUTexture
  createSampler(descriptor?: GPUSamplerDescriptor): GPUSampler
  createCommandEncoder(descriptor?: GPUCommandEncoderDescriptor): GPUCommandEncoder
  destroy(): void
}

interface GPUDeviceLostInfo {
  readonly reason: string
  readonly message: string
}

interface GPUQueue {
  submit(commandBuffers: GPUCommandBuffer[]): void
  writeBuffer(
    buffer: GPUBuffer,
    bufferOffset: number,
    data: BufferSource | SharedArrayBuffer,
    dataOffset?: number,
    size?: number,
  ): void
  writeTexture(
    destination: GPUTexelCopyTextureInfo,
    data: BufferSource | SharedArrayBuffer,
    dataLayout: GPUTexelCopyBufferLayout,
    size: GPUExtent3D,
  ): void
  copyExternalImageToTexture(
    source: GPUCopyExternalImageSourceInfo,
    destination: GPUCopyExternalImageDestInfo,
    copySize: GPUExtent3D,
  ): void
}

interface GPUShaderModuleDescriptor {
  code: string
  label?: string
}

interface GPUShaderModule {
  readonly label: string
}

type GPUTextureFormat =
  | 'rgba8unorm'
  | 'rgba8unorm-srgb'
  | 'bgra8unorm'
  | 'r32float'
  | 'rgba16float'
  | 'rgba32float'
  | 'depth24plus'

interface GPUTextureDescriptor {
  size: GPUExtent3D
  format: GPUTextureFormat
  usage: number
  dimension?: '1d' | '2d' | '3d'
  mipLevelCount?: number
  sampleCount?: number
  label?: string
}

interface GPUTexture {
  createView(descriptor?: GPUTextureViewDescriptor): GPUTextureView
  destroy(): void
  readonly width: number
  readonly height: number
  readonly depthOrArrayLayers: number
}

interface GPUTextureViewDescriptor {
  format?: GPUTextureFormat
  dimension?: '1d' | '2d' | '2d-array' | 'cube' | 'cube-array' | '3d'
  aspect?: 'all' | 'stencil-only' | 'depth-only'
  baseMipLevel?: number
  mipLevelCount?: number
  baseArrayLayer?: number
  arrayLayerCount?: number
  label?: string
}

interface GPUTextureView {
  readonly label: string
}

interface GPUSamplerDescriptor {
  addressModeU?: GPUAddressMode
  addressModeV?: GPUAddressMode
  addressModeW?: GPUAddressMode
  magFilter?: GPUFilterMode
  minFilter?: GPUFilterMode
  mipmapFilter?: GPUMipmapFilterMode
  lodMinClamp?: number
  lodMaxClamp?: number
  label?: string
}

type GPUAddressMode = 'clamp-to-edge' | 'repeat' | 'mirror-repeat'
type GPUFilterMode = 'nearest' | 'linear'
type GPUMipmapFilterMode = 'nearest' | 'linear'

interface GPUSampler {
  readonly label: string
}

interface GPUBufferDescriptor {
  size: number
  usage: number
  mappedAtCreation?: boolean
  label?: string
}

interface GPUBuffer {
  mapAsync(mode: number, offset?: number, size?: number): Promise<void>
  getMappedRange(offset?: number, size?: number): ArrayBuffer
  unmap(): void
  destroy(): void
}

interface GPUBindGroupLayoutDescriptor {
  entries: GPUBindGroupLayoutEntry[]
  label?: string
}

interface GPUBindGroupLayoutEntry {
  binding: number
  visibility: number
  buffer?: { type?: 'uniform' | 'storage' | 'read-only-storage' }
  sampler?: { type?: 'filtering' | 'non-filtering' | 'comparison' }
  texture?: {
    sampleType?: 'float' | 'unfilterable-float' | 'depth' | 'sint' | 'uint'
    viewDimension?: '1d' | '2d' | '2d-array' | 'cube' | 'cube-array' | '3d'
    multisampled?: boolean
  }
  storageTexture?: {
    access?: 'write-only' | 'read-only' | 'read-write'
    format: GPUTextureFormat
    viewDimension?: '1d' | '2d' | '2d-array' | 'cube' | 'cube-array' | '3d'
  }
}

interface GPUBindGroupLayout {
  readonly label: string
}

interface GPUPipelineLayoutDescriptor {
  bindGroupLayouts: GPUBindGroupLayout[]
  label?: string
}

interface GPUPipelineLayout {
  readonly label: string
}

interface GPUBindGroupDescriptor {
  layout: GPUBindGroupLayout | GPUPipelineLayout
  entries: GPUBindGroupEntry[]
  label?: string
}

interface GPUBindGroupEntry {
  binding: number
  resource: GPUBindingResource
}

type GPUBindingResource =
  | GPUSampler
  | GPUTextureView
  | { buffer: GPUBuffer; offset?: number; size?: number }

interface GPUBindGroup {
  readonly label: string
}

interface GPUVertexState {
  module: GPUShaderModule
  entryPoint: string
  buffers?: GPUVertexBufferLayout[]
}

interface GPUVertexBufferLayout {
  arrayStride: number
  stepMode?: 'vertex' | 'instance'
  attributes: GPUVertexAttribute[]
}

interface GPUVertexAttribute {
  format: string
  offset: number
  shaderLocation: number
}

interface GPUFragmentState {
  module: GPUShaderModule
  entryPoint: string
  targets: (GPUColorTargetState | null)[]
}

interface GPUColorTargetState {
  format: GPUTextureFormat
  blend?: GPUBlendState
  writeMask?: number
}

interface GPUBlendState {
  color: GPUBlendComponent
  alpha: GPUBlendComponent
}

interface GPUBlendComponent {
  operation?: 'add' | 'subtract' | 'reverse-subtract' | 'min' | 'max'
  srcFactor?: string
  dstFactor?: string
}

interface GPUPrimitiveState {
  topology?: 'point-list' | 'line-list' | 'line-strip' | 'triangle-list' | 'triangle-strip'
  stripIndexFormat?: 'uint16' | 'uint32'
  frontFace?: 'ccw' | 'cw'
  cullMode?: 'none' | 'front' | 'back'
}

interface GPUMultisampleState {
  count?: number
  mask?: number
  alphaToCoverageEnabled?: boolean
}

interface GPUDepthStencilState {
  format: GPUTextureFormat
  depthWriteEnabled?: boolean
  depthCompare?: string
}

interface GPURenderPipelineDescriptor {
  layout: GPUPipelineLayout | 'auto'
  vertex: GPUVertexState
  fragment?: GPUFragmentState
  primitive?: GPUPrimitiveState
  depthStencil?: GPUDepthStencilState
  multisample?: GPUMultisampleState
  label?: string
}

interface GPURenderPipeline {
  getBindGroupLayout(index: number): GPUBindGroupLayout
}

interface GPUComputePipelineDescriptor {
  layout: GPUPipelineLayout | 'auto'
  compute: { module: GPUShaderModule; entryPoint: string }
  label?: string
}

interface GPUComputePipeline {
  getBindGroupLayout(index: number): GPUBindGroupLayout
}

interface GPUCommandEncoderDescriptor {
  label?: string
}

interface GPUCommandEncoder {
  beginRenderPass(descriptor: GPURenderPassDescriptor): GPURenderPassEncoder
  beginComputePass(descriptor?: GPUComputePassDescriptor): GPUComputePassEncoder
  copyTextureToBuffer(
    source: GPUTexelCopyTextureInfo,
    destination: GPUTexelCopyBufferInfo,
    copySize: GPUExtent3D,
  ): void
  copyTextureToTexture(
    source: GPUTexelCopyTextureInfo,
    destination: GPUTexelCopyTextureInfo,
    copySize: GPUExtent3D,
  ): void
  finish(descriptor?: { label?: string }): GPUCommandBuffer
}

interface GPURenderPassDescriptor {
  colorAttachments: (GPURenderPassColorAttachment | null)[]
  depthStencilAttachment?: unknown
  label?: string
}

interface GPURenderPassColorAttachment {
  view: GPUTextureView
  resolveTarget?: GPUTextureView
  clearValue?: GPUColor
  loadOp: 'load' | 'clear'
  storeOp: 'store' | 'discard'
}

interface GPUColor {
  r: number
  g: number
  b: number
  a: number
}

interface GPURenderPassEncoder {
  setPipeline(pipeline: GPURenderPipeline): void
  setBindGroup(index: number, bindGroup: GPUBindGroup): void
  draw(vertexCount: number, instanceCount?: number, firstVertex?: number, firstInstance?: number): void
  end(): void
}

interface GPUComputePassDescriptor {
  label?: string
}

interface GPUComputePassEncoder {
  setPipeline(pipeline: GPUComputePipeline): void
  setBindGroup(index: number, bindGroup: GPUBindGroup): void
  dispatchWorkgroups(x: number, y?: number, z?: number): void
  end(): void
}

interface GPUCommandBuffer {
  readonly label: string
}

type GPUExtent3D =
  | [number, number?, number?]
  | { width: number; height?: number; depthOrArrayLayers?: number }

interface GPUTexelCopyTextureInfo {
  texture: GPUTexture
  mipLevel?: number
  origin?: { x?: number; y?: number; z?: number }
  aspect?: 'all' | 'stencil-only' | 'depth-only'
}

interface GPUTexelCopyBufferLayout {
  offset?: number
  bytesPerRow?: number
  rowsPerImage?: number
}

interface GPUTexelCopyBufferInfo {
  buffer: GPUBuffer
  offset?: number
  bytesPerRow?: number
  rowsPerImage?: number
}

interface GPUCopyExternalImageSourceInfo {
  source: ImageBitmap | HTMLCanvasElement | OffscreenCanvas | HTMLVideoElement | VideoFrame
  origin?: { x?: number; y?: number }
  flipY?: boolean
}

interface GPUCopyExternalImageDestInfo {
  texture: GPUTexture
  mipLevel?: number
  origin?: { x?: number; y?: number; z?: number }
  aspect?: 'all'
  colorSpace?: PredefinedColorSpace
  premultipliedAlpha?: boolean
}

declare const GPUBufferUsage: {
  readonly MAP_READ: number
  readonly MAP_WRITE: number
  readonly COPY_SRC: number
  readonly COPY_DST: number
  readonly INDEX: number
  readonly VERTEX: number
  readonly UNIFORM: number
  readonly STORAGE: number
  readonly INDIRECT: number
  readonly QUERY_RESOLVE: number
}

declare const GPUTextureUsage: {
  readonly COPY_SRC: number
  readonly COPY_DST: number
  readonly TEXTURE_BINDING: number
  readonly STORAGE_BINDING: number
  readonly RENDER_ATTACHMENT: number
}

declare const GPUMapMode: {
  readonly READ: number
  readonly WRITE: number
}

declare const GPUShaderStage: {
  readonly VERTEX: number
  readonly FRAGMENT: number
  readonly COMPUTE: number
}

interface Navigator {
  readonly gpu?: GPU
}

interface GPUCanvasContext {
  configure(configuration: GPUCanvasConfiguration): void
  unconfigure(): void
  getCurrentTexture(): GPUTexture
}

interface GPUCanvasConfiguration {
  device: GPUDevice
  format: GPUTextureFormat
  usage?: number
  alphaMode?: 'opaque' | 'premultiplied'
  colorSpace?: PredefinedColorSpace
}

interface HTMLCanvasElement {
  getContext(contextId: 'webgpu'): GPUCanvasContext | null
}
