-- Revert application first. Retain proposals, publication provenance and catalog.
revoke execute on function public.sportmap_propose_venue(uuid,text,text,text,text,text,text),public.sportmap_venue_proposal_queue(uuid),public.sportmap_review_venue_proposal(uuid,integer,text,jsonb) from authenticated;
notify pgrst,'reload schema';
