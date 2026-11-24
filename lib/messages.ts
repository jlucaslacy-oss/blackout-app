import { supabase } from "./supabase";

// Direct messages: only between people who follow each other. The database
// enforces it (supabase-direct-messages.sql); these are thin client helpers.

export interface Conversation {
  id: string;
  user_a: string;
  user_b: string;
  created_at: string;
  last_message_at: string | null;
  last_message_text: string | null;
  last_sender_id: string | null;
  a_read_at: string;
  b_read_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  pending?: boolean;
  failed?: boolean;
}

export function otherUserId(c: Conversation, me: string) {
  return c.user_a === me ? c.user_b : c.user_a;
}

export function isUnread(c: Conversation, me: string) {
  if (!c.last_message_at || c.last_sender_id === me) return false;
  const readAt = c.user_a === me ? c.a_read_at : c.b_read_at;
  return c.last_message_at > readAt;
}

export async function canMessage(otherId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("can_message", { other: otherId });
  return !error && data === true;
}

// Conversation id with this person, or null if you can't message them
export async function startConversation(otherId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("start_conversation", { other: otherId });
  if (error || !data) return null;
  return data as string;
}

export async function markConversationRead(conversationId: string) {
  await supabase.rpc("mark_conversation_read", { cid: conversationId });
}

export async function fetchUnreadConversations(me: string): Promise<number> {
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .not("last_message_at", "is", null);
  if (error || !data) return 0;
  return (data as Conversation[]).filter((c) => isUnread(c, me)).length;
}
