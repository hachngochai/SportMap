import { publicCover } from "@/modules/media/media-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ gameId: string; version: string }> }) {
  const { gameId, version } = await params;
  return publicCover(request, gameId, version);
}
