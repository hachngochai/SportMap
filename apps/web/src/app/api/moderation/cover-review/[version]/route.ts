import { coverReview } from "@/modules/media/media-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ version: string }> }) {
  return coverReview(request, (await params).version);
}
