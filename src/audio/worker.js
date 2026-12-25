import { render } from './dsp/render.js';
self.onmessage = ({ data }) => {
  try { const r = render(data); self.postMessage(r, r.channels.map((c) => c.buffer)); } catch (e) { self.postMessage({ key: data.key, error: String(e) }); }
};
