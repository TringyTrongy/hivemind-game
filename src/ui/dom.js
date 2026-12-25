// The one helper the interface is built with: el('p.note', { onclick }, 'words', child).
export function el(spec, props, ...kids) {
  const [tag, ...classes] = spec.split('.'), node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  if (props && (typeof props === 'string' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'style') Object.assign(node.style, v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return node;
}

// Changes the page only when something changed: the interface runs every frame.
export function put(node, name, value) {
  const seen = node._put || (node._put = {});
  if (seen[name] === value) return;
  seen[name] = value;
  if (name === 'text') node.textContent = value;
  else if (name === 'html') node.innerHTML = value;
  else if (name === 'show') node.classList.toggle('show', value);
  else if (name[0] === '.') node.classList.toggle(name.slice(1), value);
  else node.style[name] = value;
}

export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
