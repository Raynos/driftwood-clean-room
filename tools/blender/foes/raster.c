// raster.c: a z-buffer for preview.py (compiled on demand by it). x, y in pixels, z towards the lens is larger.
void raster(const float *v, int n, int W, int H, float *zb, int *id, float *ba, int cull) {
  for (int t = 0; t < n; t++) {
    const float *a = v + t * 9, *b = a + 3, *c = a + 6;
    float det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (det == 0 || (cull > 0 && det >= 0) || (cull < 0 && det <= 0)) continue;
    float x0 = a[0] < b[0] ? a[0] : b[0], x1 = a[0] > b[0] ? a[0] : b[0], y0 = a[1] < b[1] ? a[1] : b[1], y1 = a[1] > b[1] ? a[1] : b[1];
    if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1];
    int i0 = x0 < 0 ? 0 : (int)x0, i1 = x1 >= W ? W - 1 : (int)x1, j0 = y0 < 0 ? 0 : (int)y0, j1 = y1 >= H ? H - 1 : (int)y1;
    for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) {
      float px = i + .5f - a[0], py = j + .5f - a[1];
      float w1 = (px * (c[1] - a[1]) - py * (c[0] - a[0])) / det, w2 = ((b[0] - a[0]) * py - (b[1] - a[1]) * px) / det, w0 = 1 - w1 - w2;
      if (w0 < -1e-4f || w1 < -1e-4f || w2 < -1e-4f) continue;
      float z = a[2] * w0 + b[2] * w1 + c[2] * w2; int k = j * W + i;
      if (z > zb[k]) { zb[k] = z; id[k] = t; ba[k * 2] = w1; ba[k * 2 + 1] = w2; }
    }
  }
}
