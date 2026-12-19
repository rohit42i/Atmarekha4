export function slugifyStory(value = '') {
  return String(value).toLowerCase().trim().normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'untitled';
}

const ALLOWED_TAGS = new Set(['P','BR','H1','H2','H3','H4','BLOCKQUOTE','STRONG','B','EM','I','U','S','SUP','SUB','CODE','PRE','UL','OL','LI','HR','A','SPAN','DIV','FIGURE','FIGCAPTION','IMG','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD']);
const ALLOWED_STYLES = new Set(['text-align','font-family','font-size','font-style','font-weight','line-height','width','max-width','height','display','margin','margin-top','margin-bottom','margin-left','margin-right','padding','padding-left','padding-right','padding-top','padding-bottom','color','background-color','text-indent','border','border-left','border-top','border-bottom','border-collapse','vertical-align','white-space','letter-spacing']);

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
        } else if ((child.tagName === 'IMG' && (name === 'src' || name === 'alt' || name === 'title')) || ((child.tagName === 'TH' || child.tagName === 'TD') && (name === 'colspan' || name === 'rowspan' || name === 'scope'))) {
          if (name === 'src') { try { const url = new URL(attr.value, window.location.origin); if (url.protocol !== 'https:') child.removeAttribute('src'); } catch { child.removeAttribute('src'); } }
        } else if (!(child.tagName === 'A' && name === 'target')) child.removeAttribute(attr.name);
      });
      clean(child);
    });
  };
  clean(doc.body);
  return doc.body.innerHTML;
}
