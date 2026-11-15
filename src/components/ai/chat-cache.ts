export type CachedChat = { id: string; messages: Array<{ id?: string; role: string; content: string; attachments?: Array<{ id: string; originalName: string; mimeType: string }> }>; before: string | null; modelId: string; updatedAt: number };
const key = (email: string) => 'viola_ai_chats_v1:' + email.trim().toLowerCase();
export function readChatCache(email: string): { lastId: string | null; chats: Record<string, CachedChat> } {
  try {
    const stored = JSON.parse(localStorage.getItem(key(email)) || 'null');
    if (stored && typeof stored === 'object' && stored.chats && typeof stored.chats === 'object') return { lastId: typeof stored.lastId === 'string' ? stored.lastId : null, chats: stored.chats };
  } catch { /* Storage can be unavailable or contain invalid data. */ }
  return { lastId: null, chats: {} };
}
export function saveChatCache(email: string, chat: CachedChat) {
  try {
    const cache = readChatCache(email);
    if (JSON.stringify(chat).length > 500000) return;
    cache.chats[chat.id] = chat;
    const sorted = Object.values(cache.chats).sort ( (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 8);
    cache.chats = Object.fromEntries(sorted.map(item => [item.id, item]));
    localStorage.setItem(key(email), JSON.stringify(cache));
  } catch { /* Chat remains available from the server. */ }
}
export function setLastCachedChat(email: string, id: string | null) {
  try { const cache = readChatCache(email); cache.lastId = id; localStorage.setItem(key(email), JSON.stringify(cache)); } catch { /* Navigation does not depend on storage. */ }
}
export function removeCachedChat(email: string, id?: string) {
  try { if (!id) { localStorage.removeItem(key(email)); return; } const cache = readChatCache(email); delete cache.chats[id]; if (cache.lastId === id) cache.lastId = null; localStorage.setItem(key(email), JSON.stringify(cache)); } catch { /* Server state remains authoritative. */ }
}
