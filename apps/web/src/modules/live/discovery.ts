"use client";

import {useEffect,useMemo} from "react";
import type {GameResult} from "@/modules/games/contracts";
import {useSportMapLive} from "./provider";

export function useDiscoveryLive(games: GameResult[], personalized: boolean) {
  const {enabled,data,connection,watchCards} = useSportMapLive();
  const key = enabled ? JSON.stringify(games.slice(0,24).map(result => result.game.id)) : "[]";
  useEffect(() => {
    if (!enabled) return;
    watchCards(JSON.parse(key));
    return () => watchCards([]);
  }, [enabled,key,watchCards]);
  return {
    games: useMemo(() => {
      const slots = data?.slots;
      if (!slots) return games;
      return games.flatMap(result => {
        const live = slots[result.game.id];
        if (live === null && personalized) return [];
        if (!live) return [result];
        return [{...result, liveState:live.state, game:{...result.game,
          openSlots:live.openSlots, acceptsRequests:live.acceptsRequests && ["open","full"].includes(live.state),
          positions:live.openSlots===0?null:result.game.positions}}];
      });
    }, [data?.slots,games,personalized]),
    catalog:personalized ? data?.catalog ?? null : null,
    connected:connection==="connected" || connection==="periodic",
  };
}
