export type CompressedImage = {
  dataUrl: string
  width: number
  height: number
  bytes: number
}

const MAX_EDGE = 1280
const MAX_BYTES = Math.floor(1.2 * 1024 * 1024)

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('image decode failed'))
    image.src = url
  })
}

function dataUrlBytes(dataUrl: string) {
  const comma = dataUrl.indexOf(',')
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  return Math.floor((payload.length * 3) / 4)
}

/** Browser-side downscale for upload; keep long edge at 1280px and JPEG under 1.2 MiB. */
export async function compressImage(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('unsupported image type')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await loadImage(objectUrl)
    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight))
    const width = Math.max(1, Math.round(image.naturalWidth * scale))
    const height = Math.max(1, Math.round(image.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('canvas unavailable')
    context.drawImage(image, 0, 0, width, height)
    for (const quality of [0.82, 0.72, 0.62, 0.52]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      const bytes = dataUrlBytes(dataUrl)
      if (bytes <= MAX_BYTES) {
        return { dataUrl, width, height, bytes }
      }
    }
    throw new Error('image still too large')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
