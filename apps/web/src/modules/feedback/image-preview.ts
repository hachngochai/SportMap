import {imageByteLimit} from "./contract";

const imageTypes = new Set(["image/jpeg","image/png","image/webp"]);

export async function prepareFeedbackImage(file: File) {
  if (!imageTypes.has(file.type) || file.size===0 || file.size>8*1024*1024) throw new Error("Invalid image");
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth*image.naturalHeight>36_000_000) throw new Error("Image too large");
    for (const edge of [640,512,400]) {
      const scale = Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1,Math.floor(image.naturalWidth*scale));
      canvas.height = Math.max(1,Math.floor(image.naturalHeight*scale));
      const context = canvas.getContext("2d",{alpha:false});
      if (!context) throw new Error("Image cannot be decoded");
      context.fillStyle = "#fff";
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      const blob = await new Promise<Blob|null>(resolve => canvas.toBlob(resolve,"image/png"));
      if (blob && blob.size<=imageByteLimit) {
        return await new Promise<string>((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",",2)[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
    }
    throw new Error("Image exceeds upload budget");
  } finally {
    URL.revokeObjectURL(url);
  }
}
