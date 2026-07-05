const BASE = '/api/v1';

export async function getGames(): Promise<{ data: any[] }> {
  const res = await fetch(`${BASE}/games`);
  if (!res.ok) throw new Error(`Failed to fetch games: ${res.status}`);
  return res.json();
}

export async function getGame(slugOrId: string): Promise<any> {
  const res = await fetch(`${BASE}/games/${slugOrId}`);
  if (!res.ok) throw new Error(`Failed to fetch game: ${res.status}`);
  return res.json();
}

export async function generateGame(prompt: string): Promise<any> {
  const res = await fetch(`${BASE}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Generate failed (${res.status}): ${text}`);
  }
  return res.json();
}

export async function playGame(slugOrId: string): Promise<void> {
  await fetch(`${BASE}/games/${slugOrId}/play`, { method: 'POST' });
}

export async function likeGame(slugOrId: string): Promise<void> {
  await fetch(`${BASE}/games/${slugOrId}/like`, { method: 'POST' });
}
