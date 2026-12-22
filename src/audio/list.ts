/** The list of what is recorded (voices.json, score.json), asked for again when the line drops: without it the whole session would be silent. */
export async function fetchList<T>(get: (url: string) => Promise<Response>, url: string, waits: readonly number[] = [2, 5, 15, 45, 120]): Promise<T> {
  for (let i = 0; ; i++) {
    let r: Response | null = null;
    try { r = await get(url); if (r.ok) return (await r.json()) as T; } catch { /* the line dropped */ }
    if (i >= waits.length || (r && r.status === 404)) return {} as T;
    await new Promise((ok) => setTimeout(ok, waits[i] * 1000));
  }
}
