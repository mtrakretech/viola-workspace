type Turn = { role: string; content: string };

export function compactChatHistory(newestFirst: Turn[], prompt: string, characterBudget: number) {
  const turns = newestFirst.filter(t => t.role === 'user' || t.role === 'assistant');
  const recent: Turn[] = [];
  let remaining = Math.floor(characterBudget * 0.8);
  for (const turn of turns.slice(0, 15)) {
    if (remaining <= 0) break;
    const content = turn.content.slice(0, remaining);
    recent.push({role: turn.role, content});
    remaining -= content.length;
  }
  const terms = new Set(prompt.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)?.slice(0, 64) ?? []);
  const older = turns.slice(recent.length).map((turn, index) => {
    const text = turn.content.slice(0, 4000);
    const score = [...terms].filter(term => text.toLowerCase().includes(term)).length;
    return {index, score, text: turn.role + ': ' + text.slice(0, 500)};
  }).sort((a,b) => b.score - a.score || a.index - b.index).slice(0, 6);
  const excerpts = older.sort((a,b) => b.index - a.index).map(item => item.text).join('\n').slice(0, Math.floor(characterBudget * 0.2));
  return {recent: recent.reverse(), excerpts};
}
