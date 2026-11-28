import { profileMedia } from "@/modules/media/media-proxy";

async function gallery(request: Request, { params }: { params: Promise<{ slot: string }> }) {
  return profileMedia(request, (await params).slot);
}

export const GET = gallery;
export const PUT = gallery;
export const DELETE = gallery;
