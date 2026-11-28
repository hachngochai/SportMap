import type { vi } from "@/i18n/vi";
import type { GameResult, Sport } from "./contracts";
import { GameCard } from "./game-card";

export function GameResults({ results, sports, selectedVenue, selectedGame,wide, ...props }: {
  results: GameResult[]; sports: Sport[]; language: "vi" | "en"; copy: typeof vi; timeZone: string;
  selectedVenue: string | null;selectedGame?:string; sample: boolean; canSignIn: boolean; now?: string; wide: boolean; boundary?: string | null;
}) {
  const byId = new Map(sports.map(sport => [sport.id, sport]));
  return <div className={`grid gap-4 ${wide ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>
    {results.map((result,index) => <GameCard key={result.game.id} result={result} sport={byId.get(result.game.sportId)}
      highlight={index===0 && !!result.recommendationReasons}
      selected={result.game.id===selectedGame||result.game.venue.id === selectedVenue} {...props} />)}
  </div>;
}
