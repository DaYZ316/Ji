// The transport owns authentication and cancellation; this decoder only consumes frames.
export async function readSse(stream: ReadableStream<Uint8Array>, receive: (data: string) => void) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (; ;) {
      const {value, done} = await reader.read()
      buffer += decoder.decode(value, {stream: !done})
      let boundary: RegExpExecArray | null
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index)
        buffer = buffer.slice(boundary.index + boundary[0].length)
        const data = frame
          .split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).replace(/^ /, ''))
          .join('\n')
        if (data) receive(data)
      }
      if (buffer.length > 1_048_576) throw new Error('SSE_FRAME_TOO_LARGE')
      if (done) return
    }
  } finally {
    await reader.cancel().catch(() => {
    })
    reader.releaseLock()
  }
}
