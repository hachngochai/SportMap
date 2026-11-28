import { profileMedia } from "@/modules/media/media-proxy";

function avatar(request: Request) {
  return profileMedia(request);
}

export const GET = avatar;
export const PUT = avatar;
export const DELETE = avatar;
