export function slugifyStory(value = '') {
  return String(value).toLowerCase().trim().normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'untitled';
}

const ALLOWED_TAGS = new Set(['P','BR','H1','H2','H3','BLOCKQUOTE','STRONG','B','EM','I','U','S','SUP','SUB','CODE','PRE','UL','OL','LI','HR','A','SPAN','DIV','FIGURE','FIGCAPTION','IMG']);
const ALLOWED_STYLES = new Set(['text-align','font-family','font-size','line-height','width','max-width','height','display','margin','color','background-color','text-indent']);

export function sanitizeStoryHtml(html = '') {
  if (typeof window === 'undefined') return String(html || '');
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const clean = node => {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === 8) { child.remove(); return; }
      if (child.nodeType !== 1) return;
      if (!ALLOWED_TAGS.has(child.tagName)) {
        child.replaceWith(...child.childNodes);
        return;
      }
      [...child.attributes].forEach(attr => {
        const name = attr.name.toLowerCase();
        if (name === 'style') {
          const styles = [...child.style].filter(key => ALLOWED_STYLES.has(key)).map(key => key + ':' + child.style.getPropertyValue(key)).join(';');
          if (styles) child.setAttribute('style', styles); else child.removeAttribute('style');
        } else if (name === 'class' && child.tagName === 'P' && attr.value === 'story-scene-break') { /* allow one fixed editor class */
        } else if (child.tagName === 'A' && name === 'href') {
          try { const url = new URL(attr.value, window.location.origin); if (!['http:','https:','mailto:'].includes(url.protocol)) child.removeAttribute('href'); else child.setAttribute('rel','noopener noreferrer'); } catch { child.removeAttribute('href'); }
        } else if (child.tagName === 'IMG' && (name === 'src' || name === 'alt')) {
          if (name === 'src') { try { const url = new URL(attr.value, window.location.origin); if (url.protocol !== 'https:') child.removeAttribute('src'); } catch { child.removeAttribute('src'); } }
        } else if (!(child.tagName === 'A' && name === 'target')) child.removeAttribute(attr.name);
      });
      clean(child);
    });
  };
  clean(doc.body);
  return doc.body.innerHTML;
}
