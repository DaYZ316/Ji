/** Decode before revealing the channel; an unavailable image uses the existing fallback mark. */
export async function loadConnectionIcon(icon: string | null | undefined): Promise<string | null> {
  if (!icon) return null
  const image = new Image()
  image.src = icon
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      image.decode(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Icon loading timed out')), 10000)
      }),
    ])
    return icon
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
