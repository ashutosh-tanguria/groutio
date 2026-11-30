export class GraphicsError extends Error {}

export function openWebGL() {
  const canvas = document.createElement('canvas')
  const attributes: WebGLContextAttributes = { alpha: false, antialias: true, powerPreference: 'high-performance' }
  let context: WebGL2RenderingContext | null
  try {
    context = canvas.getContext('webgl2', attributes) ?? canvas.getContext('webgl2', { ...attributes, antialias: false })
  } catch {
    throw new GraphicsError('The browser blocked access to WebGL 2.')
  }
  if (!context) throw new GraphicsError('This browser or graphics device could not start WebGL 2.')
  return { canvas, context }
}
