export class PngTooLargeError extends RangeError {}

export function isPngContentType(headers: Headers) {
  return headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() === "image/png";
}

export async function readPngBody(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.getReader();
  let bytes = new Uint8Array(0);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return bytes.subarray(0, size);
      const nextSize = size + value.length;
      if (nextSize > limit) throw new PngTooLargeError("PNG exceeds size limit");
      if (nextSize > bytes.length) {
        const grown = new Uint8Array(Math.min(limit, Math.max(nextSize, 2 * bytes.length)));
        grown.set(bytes.subarray(0, size));
        bytes = grown;
      }
      bytes.set(value, size);
      size = nextSize;
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
