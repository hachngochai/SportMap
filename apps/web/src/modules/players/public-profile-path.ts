const prefix = "/players/";

export function isPlayerProfileId(id: string) {
  return id.length === 36 && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
}

export function isPlayerProfilePath(path: string) {
  return path.startsWith(prefix) && isPlayerProfileId(path.slice(prefix.length));
}
