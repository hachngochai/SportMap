import "server-only";
import { notFound, redirect } from "next/navigation";
import { allowsAuthMutation, createAuthClient, getSessionUser } from "./server";

export async function requireUser(path: string) {
  const client = await createAuthClient();
  if (!client) notFound();
  const user = path === "/account/delete" ? (await client.auth.getUser()).data.user : await getSessionUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(path));
  return { client, user };
}

export async function mutationClient() {
  if (!(await allowsAuthMutation())) return null;
  const client = await createAuthClient({ writeCookies: true });
  if (!client || !(await client.auth.getUser()).data.user) return null;
  return client;
}
