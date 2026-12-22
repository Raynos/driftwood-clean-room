// The cliffs' drawings, made off the page's own thread as it loads (cliffPaint.ts cliffsAside).
import { cliffDrawing } from './cliffDraw';

const d = cliffDrawing();
(self as unknown as { postMessage(m: unknown, hand: Transferable[]): void }).postMessage(d, [d.buffer as ArrayBuffer]);
