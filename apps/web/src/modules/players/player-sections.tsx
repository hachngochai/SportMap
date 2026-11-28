import type { ReactNode } from "react";
import { Megaphone, UserSearch, UsersRound } from "lucide-react";
import { redesignVi } from "@/i18n/redesign-vi";
import { SegmentedLinks } from "@/modules/ui/segmented-links";

export function PlayerSections({ active, intents, groups }: {
  active: "/players" | "/intents" | "/groups"; intents: boolean; groups: boolean;
}) {
  const copy = redesignVi.players;
  const items: { href: string; label: string; icon?: ReactNode }[] = [
    { href: "/players", label: copy.find, icon: <UserSearch size={16} aria-hidden="true" /> },
  ];
  if (intents) items.push({ href: "/intents", label: copy.invites, icon: <Megaphone size={16} aria-hidden="true" /> });
  if (groups) items.push({ href: "/groups", label: copy.groups, icon: <UsersRound size={16} aria-hidden="true" /> });
  return items.length > 1 ? <SegmentedLinks label={copy.section} items={items} active={active} /> : null;
}
