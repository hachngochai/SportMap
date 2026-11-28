import { reportedCover } from "@/modules/media/media-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ reportId: string }> }) {
  return reportedCover(request, (await params).reportId);
}
