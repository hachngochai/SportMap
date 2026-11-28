export const avatarByteLimit = 300 * 1024;
export const coverByteLimit = 600 * 1024;
const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const encoder = new TextEncoder();

export class MediaTooLargeError extends RangeError {}

export async function readBytes(stream: ReadableStream<Uint8Array> | null, limit: number) {
  if (!stream) throw new Error("Missing body");
  const reader = stream.getReader();
  const bytes = new Uint8Array(limit);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return bytes.slice(0, offset);
      if (offset + value.length > limit) throw new MediaTooLargeError("Body too large");
      bytes.set(value, offset);
      offset += value.length;
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function join(parts: Uint8Array[]) {
  const result = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function chunk(type: string, data = new Uint8Array()) {
  const result = new Uint8Array(data.length + 12);
  const view = new DataView(result.buffer);
  view.setUint32(0, data.length);
  result.set(encoder.encode(type), 4);
  result.set(data, 8);
  view.setUint32(data.length + 8, crc32(result.subarray(4, -4)));
  return result;
}

async function normalizePng(bytes: Uint8Array<ArrayBuffer>, expectedWidth: number, expectedHeight: number, byteLimit: number) {
  if (bytes.length > byteLimit) throw new MediaTooLargeError("PNG exceeds size limit");
  if (!signature.every((byte, index) => bytes[index] === byte)) throw new Error("Invalid PNG");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [];
  let header: Uint8Array | undefined;
  let offset = 8;
  let ended = false;
  let afterData = false;
  while (offset + 12 <= bytes.length) {
    const size = view.getUint32(offset);
    const end = offset + size + 12;
    if (end > bytes.length) throw new Error("Truncated chunk");
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const data = bytes.subarray(offset + 8, end - 4);
    if (!/^[A-Za-z]{4}$/.test(type) || crc32(bytes.subarray(offset + 4, end - 4)) !== view.getUint32(end - 4)) {
      throw new Error("Invalid chunk");
    }
    if (!header) {
      if (type !== "IHDR" || size !== 13) throw new Error("Missing header");
      header = data;
    } else if (type === "IDAT") {
      if (afterData) throw new Error("Nonconsecutive data");
      if (parts.length >= 512) throw new Error("Too many chunks");
      parts.push(data);
    } else if (type === "IEND") {
      if (size !== 0 || end !== bytes.length) throw new Error("Invalid end");
      ended = true;
      break;
    } else {
      // Reject animation, duplicate headers and unsupported critical chunks.
      if (["acTL", "fcTL", "fdAT", "tRNS"].includes(type) || type[0] === type[0].toUpperCase()) throw new Error("Unsupported PNG");
      afterData ||= parts.length > 0;
    }
    offset = end;
  }
  if (!header || !ended || parts.length === 0) throw new Error("Incomplete PNG");
  const dimensions = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const width = dimensions.getUint32(0), height = dimensions.getUint32(4);
  const color = header[9];
  if (width !== expectedWidth || height !== expectedHeight || header[8] !== 8 || (color !== 2 && color !== 6)
    || header[10] !== 0 || header[11] !== 0 || header[12] !== 0) throw new Error("Unsupported raster");

  const row = 1 + width * (color === 6 ? 4 : 3);
  // Overflow while inflating is a malformed raster. Overflow while
  // recompressing a validated raster is a media size error.
  const decoded = await readBytes(new Blob([join(parts)]).stream().pipeThrough(new DecompressionStream("deflate")), row * height)
    .catch(error => {
      if (error instanceof MediaTooLargeError) throw new Error("Invalid raster length");
      throw error;
    });
  if (decoded.length !== row * height) throw new Error("Invalid raster length");
  for (let i = 0; i < decoded.length; i += row) if (decoded[i] > 4) throw new Error("Invalid raster filter");
  const compressed = await readBytes(new Blob([decoded]).stream().pipeThrough(new CompressionStream("deflate")), byteLimit - 57);
  return join([signature, chunk("IHDR", new Uint8Array(header)), chunk("IDAT", compressed), chunk("IEND")]);
}

export const normalizeAvatar = (bytes: Uint8Array<ArrayBuffer>) => normalizePng(bytes, 256, 256, avatarByteLimit);
export const normalizeCover = (bytes: Uint8Array<ArrayBuffer>) => normalizePng(bytes, 512, 288, coverByteLimit);

export async function sha256(bytes: Uint8Array<ArrayBuffer>) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (value) => value.toString(16).padStart(2, "0")).join("");
}
