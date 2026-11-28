import { groupPhotosEnabled } from "@/modules/groups/service";
import { groupPhotoReview } from "@/modules/media/media-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ version: string }> }) {
  if (!groupPhotosEnabled()) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return groupPhotoReview(request, (await params).version);
}
