export const MAX_RAW_AVATAR_BYTES = 10 * 1024 * 1024
export const MAX_EXPORT_AVATAR_BYTES = Math.floor(1.5 * 1024 * 1024)
export const AVATAR_EXPORT_SIZE = 512
export const MIN_AVATAR_ZOOM = 1
export const MAX_AVATAR_ZOOM = 3
export const AVATAR_CROP_VIEWPORT = 280

export type AvatarFileError = 'invalidType' | 'tooLarge'

export function validateAvatarFile(file: Pick<File, 'type' | 'size'>): AvatarFileError | null {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return 'invalidType'
  }
  if (file.size <= 0 || file.size > MAX_RAW_AVATAR_BYTES) {
    return 'tooLarge'
  }
  return null
}

export function computeCoverScale(imageWidth: number, imageHeight: number, viewportSize: number) {
  if (imageWidth <= 0 || imageHeight <= 0 || viewportSize <= 0) return 1
  return Math.max(viewportSize / imageWidth, viewportSize / imageHeight)
}

export function clampCropOffset(
  offsetX: number,
  offsetY: number,
  imageWidth: number,
  imageHeight: number,
  scale: number,
  viewportSize: number,
) {
  const drawWidth = imageWidth * scale
  const drawHeight = imageHeight * scale
  const maxX = Math.max(0, (drawWidth - viewportSize) / 2)
  const maxY = Math.max(0, (drawHeight - viewportSize) / 2)
  return {
    x: Math.max(-maxX, Math.min(maxX, offsetX)) || 0,
    y: Math.max(-maxY, Math.min(maxY, offsetY)) || 0,
  }
}

export function loadAvatarImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      if (image.naturalWidth < 1 || image.naturalHeight < 1) {
        reject(new Error('invalid image dimensions'))
        return
      }
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('image decode failed'))
    }
    image.src = objectUrl
  })
}

export function drawCropPreview(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  zoom: number,
  offsetX: number,
  offsetY: number,
  viewportSize: number,
  maskColor: string,
  ringColor: string,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  const pixelSize = Math.round(viewportSize * dpr)
  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize
    canvas.height = pixelSize
  }
  const context = canvas.getContext('2d')
  if (!context) return
  context.save()
  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.clearRect(0, 0, viewportSize, viewportSize)

  const scale = computeCoverScale(image.naturalWidth, image.naturalHeight, viewportSize) * zoom
  const drawWidth = image.naturalWidth * scale
  const drawHeight = image.naturalHeight * scale
  const clamped = clampCropOffset(
    offsetX,
    offsetY,
    image.naturalWidth,
    image.naturalHeight,
    scale,
    viewportSize,
  )
  const dx = viewportSize / 2 - drawWidth / 2 + clamped.x
  const dy = viewportSize / 2 - drawHeight / 2 + clamped.y

  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, dx, dy, drawWidth, drawHeight)

  // Dim everything outside the circular avatar aperture while keeping the inner disc crisp.
  context.fillStyle = maskColor
  context.beginPath()
  context.rect(0, 0, viewportSize, viewportSize)
  context.arc(viewportSize / 2, viewportSize / 2, viewportSize / 2 - 1, 0, Math.PI * 2, true)
  context.fill('evenodd')

  context.strokeStyle = ringColor
  context.lineWidth = 1.5
  context.beginPath()
  context.arc(viewportSize / 2, viewportSize / 2, viewportSize / 2 - 1, 0, Math.PI * 2)
  context.stroke()
  context.restore()
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('avatar encode failed'))
          return
        }
        resolve(blob)
      },
      'image/jpeg',
      quality,
    )
  })
}

export async function exportCroppedAvatar(
  image: HTMLImageElement,
  zoom: number,
  offsetX: number,
  offsetY: number,
  viewportSize: number,
): Promise<Blob> {
  const scale = computeCoverScale(image.naturalWidth, image.naturalHeight, viewportSize) * zoom
  const drawWidth = image.naturalWidth * scale
  const drawHeight = image.naturalHeight * scale
  const clamped = clampCropOffset(
    offsetX,
    offsetY,
    image.naturalWidth,
    image.naturalHeight,
    scale,
    viewportSize,
  )
  const dx = viewportSize / 2 - drawWidth / 2 + clamped.x
  const dy = viewportSize / 2 - drawHeight / 2 + clamped.y
  const ratio = AVATAR_EXPORT_SIZE / viewportSize

  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_EXPORT_SIZE
  canvas.height = AVATAR_EXPORT_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas unavailable')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, AVATAR_EXPORT_SIZE, AVATAR_EXPORT_SIZE)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, dx * ratio, dy * ratio, drawWidth * ratio, drawHeight * ratio)

  for (const quality of [0.88, 0.8, 0.72]) {
    const blob = await canvasToJpegBlob(canvas, quality)
    if (blob.size <= MAX_EXPORT_AVATAR_BYTES) return blob
  }
  throw new Error('avatar still too large')
}
