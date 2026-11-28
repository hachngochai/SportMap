import { gameCover } from "@/modules/media/media-proxy";

async function cover(request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  return gameCover(request, (await params).gameId);
}

export const GET = cover;
export const PUT = cover;
export const DELETE = cover;
