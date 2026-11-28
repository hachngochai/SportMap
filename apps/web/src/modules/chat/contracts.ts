export type MessageStatus = "saved" | "limited" | "failed";
export type SendMessage = (previous: MessageStatus | null, form: FormData) => Promise<MessageStatus>;

export type MessagePage<T> = { messages: T[]; older: string | null };

export function messageCursor(value: string | string[] | undefined): string | null {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= BigInt("9223372036854775807") ? value : null;
}

export type GameThread = {
  title: string;
  time_zone: string;
  can_send: boolean;
  page: MessagePage<{ id: string; mine: boolean; alias: string; text: string; sent_at: string }>;
};
