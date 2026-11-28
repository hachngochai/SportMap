export type WaitlistOffer = { game_id: string; expires_at: string; time_zone: string };
type PairOffer = WaitlistOffer & { id: string; role: string; status: string; confirmed_offer: boolean };

export function slotAnchor(gameId: string) {
  return "slot-" + gameId;
}

export function pairAnchor(pairId: string) {
  return "pair-" + pairId;
}

export function activeOfferTargets(offers: WaitlistOffer[], pairs: PairOffer[], now: number) {
  const result = new Map<string, { expiresAt: string; timeZone: string; anchor: string }>();

  function add(offer: WaitlistOffer, anchor: string) {
    const deadline = Date.parse(offer.expires_at);
    if (!Number.isFinite(deadline) || deadline <= now) return;
    const previous = result.get(offer.game_id);
    if (previous && Date.parse(previous.expiresAt) <= deadline) return;
    result.set(offer.game_id, { expiresAt: offer.expires_at, timeZone: offer.time_zone, anchor });
  }

  for (const offer of offers) add(offer, slotAnchor(offer.game_id));
  for (const pair of pairs) {
    if (pair.status === "offered" && (pair.role === "inviter" || pair.role === "partner") && !pair.confirmed_offer) {
      add(pair, pairAnchor(pair.id));
    }
  }
  return result;
}
