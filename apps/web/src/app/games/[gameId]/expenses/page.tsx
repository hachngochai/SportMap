import { notFound } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { sessionExpenseVi as copy } from "@/i18n/session-expense-vi";
import { productVi } from "@/i18n/product-vi";
import { requireUser } from "@/modules/auth/guard";
import { expenseSheet } from "@/modules/games/expenses/contract";
import { SessionExpenseSheet } from "@/modules/games/expenses/sheet";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function SessionExpensesPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId) || !await sessionLocationsEnabled()) notFound();
  const { client } = await requireUser("/games/" + gameId + "/expenses");
  const result = await client.rpc("sportmap_session_expenses", { target_game: gameId });
  if (result.error) throw new Error("Unable to load session expenses.");
  if (!result.data) notFound();
  const sheet = expenseSheet.parse(result.data);
  return <PageContainer className="max-w-2xl">
    <PageBackButton href="/my-games" label={productVi.sections.activity} />
    <PageHeader title={copy.heading} description={sheet.title} />
    <p className="mt-3 text-sm text-slate-700">{sheet.host ? copy.help : copy.offApp}</p>
    <SessionExpenseSheet gameId={gameId} sheet={sheet} />
  </PageContainer>;
}
