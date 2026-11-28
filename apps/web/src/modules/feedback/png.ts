import {imageByteLimit} from "./contract.ts";

const signature = Uint8Array.of(137,80,78,71,13,10,26,10);
const maxEdge = 640;
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({length:256},(_, value) => {
  let crc = value;
  for (let bit=0;bit<8;bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  return crc >>> 0;
});

function checksum(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function concat(parts: Uint8Array[]) {
  const output = new Uint8Array(parts.reduce((length, part) => length + part.length,0));
  let offset=0;
  for (const part of parts) { output.set(part,offset); offset += part.length; }
  return output;
}

function chunk(type: string, pixels: Uint8Array) {
  const data = concat([encoder.encode(type),pixels]);
  const output = new Uint8Array(data.length+8);
  const view = new DataView(output.buffer);
  view.setUint32(0,pixels.length);
  output.set(data,4);
  view.setUint32(output.length-4,checksum(data));
  return output;
}

export async function sanitizeFeedbackPng(bytes: Uint8Array) {
  if (bytes.length>imageByteLimit || bytes.length<57 || signature.some((byte,index) => bytes[index]!==byte)) {
    throw new Error("Invalid PNG");
  }
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let header: Uint8Array | null = null;
  let rows = 0;
  let stride = 0;
  let ended = false;
  const compressed: Uint8Array[] = [];
  for (let position=8;position+12<=bytes.length;) {
    const size = view.getUint32(position);
    const end = position+8+size;
    if (end+4>bytes.length || checksum(bytes.subarray(position+4,end))!==view.getUint32(end)) throw new Error("Invalid chunk");
    const code = decoder.decode(bytes.subarray(position+4,position+8));
    const data = bytes.subarray(position+8,end);
    if (code==="IHDR") {
      if (position!==8 || size!==13) throw new Error("Invalid header");
      const width=view.getUint32(position+8), height=view.getUint32(position+12);
      if (width<1 || height<1 || Math.max(width,height)>maxEdge || data[8]!==8 ||
        (data[9]!==2 && data[9]!==6) || data[10]!==0 || data[11]!==0 || data[12]!==0) throw new Error("Unsupported PNG format");
      header = data;
      rows = height;
      stride = 1 + width * (data[9]===6 ? 4 : 3);
    } else if (!header) throw new Error("Missing header");
    else if (code==="IDAT") compressed.push(data);
    else if (code==="IEND") {
      if (size!==0 || end+4!==bytes.length) throw new Error("Invalid end");
      ended = true;
      break;
    } else if (!/^[a-z][A-Za-z]{3}$/.test(code)) throw new Error("Unsupported chunk");
    position=end+4;
  }
  if (!header || !ended || !compressed.length) throw new Error("Incomplete PNG");
  const raw = new Uint8Array(rows*stride);
  const stream = new Blob([concat(compressed)]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  let offset=0;
  try {
    for (;;) {
      const {done,value} = await stream.read();
      if (done) break;
      if (offset+value.length>raw.length) throw new Error("Image exceeds decoded budget");
      raw.set(value,offset);
      offset+=value.length;
    }
  } finally { await stream.cancel().catch(() => {}); stream.releaseLock(); }
  if (offset!==raw.length) throw new Error("Incomplete pixels");
  for (let row=0;row<rows;row++) if (raw[row*stride]>4) throw new Error("Invalid PNG filter");
  const scanlines = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  const pixels = new Uint8Array(await new Response(scanlines).arrayBuffer());
  const clean = concat([signature,chunk("IHDR",header),chunk("IDAT",pixels),chunk("IEND",new Uint8Array())]);
  if (clean.length>imageByteLimit) throw new Error("Image exceeds upload budget");
  return clean;
}
