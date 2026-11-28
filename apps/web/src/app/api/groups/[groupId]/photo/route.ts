import { groupPhotosEnabled } from "@/modules/groups/service";
import { groupPhoto } from "@/modules/media/media-proxy";

async function handle(request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  if (!groupPhotosEnabled()) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return groupPhoto(request, (await params).groupId);
}

export { handle as GET, handle as PUT, handle as DELETE };
