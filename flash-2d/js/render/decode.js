// Fetches a picture, decodes it and shrinks it to fit. Runs in a worker, because shrinking a big painting takes longer than a
// frame; where workers are missing, film.js calls the same function directly.
export async function picture(url, max) {
  const r = await fetch(url); if (!r.ok) return null; let bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply' }); const w = bmp.width, h = bmp.height, k = Math.min(1, max / Math.max(w, h));
  if (k < 1) { const s = await createImageBitmap(bmp, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high' }); bmp.close(); bmp = s; }
  return { bmp, w, h };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({ data: { id, url, max } }) => { try { const p = await picture(url, max); self.postMessage({ id, p }, p ? [p.bmp] : []); } catch (e) { self.postMessage({ id, error: String(e) }); } };
