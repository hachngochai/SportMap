import { finderAvatar } from "@/modules/media/media-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ profileId: string; sport: string }> }) {
  const { profileId, sport } = await params;
  return finderAvatar(request, profileId, sport);
}
