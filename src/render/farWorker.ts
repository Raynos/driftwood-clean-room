import { cutter } from './farCut';

const cut = cutter();
addEventListener('message', async (e: MessageEvent<{ idx: Uint32Array; pos: Float32Array; paint: Float32Array | null; err: number }>) => {
  const { idx, pos, paint, err } = e.data, out = await (await cut)(idx, pos, paint, err);
  (self as unknown as Worker).postMessage(out, [out.buffer]);
});
