export function slugifyStory(value = '') {
  return String(value).toLowerCase().trim().normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'untitled';
}

const ALLOWED_TAGS = new Set(['P','BR','H1','H2','H3','H4','BLOCKQUOTE','STRONG','B','EM','I','U','S','SUP','SUB','CODE','PRE','UL','OL','LI','HR','A','SPAN','DIV','FIGURE','FIGCAPTION','IMG','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD']);
const ALLOWED_STYLES = new Set(['text-align','font-family','font-size','font-style','font-weight','font-variant','line-height','width','max-width','height','display','margin','margin-top','margin-bottom','margin-left','margin-right','padding','padding-left','padding-right','padding-top','padding-bottom','color','background-color','text-indent','text-decoration','text-decoration-line','text-decoration-style','border','border-left','border-top','border-bottom','border-collapse','vertical-align','white-space','letter-spacing']);

export function sanitizeStoryHtml(html = '') {
  if (typeof window === 'undefined') return String(html || '');
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');

  // Office and older rich-text editors often encode formatting with FONT tags.
  // Convert those to safe inline styles before removing unsupported markup.
  doc.body.querySelectorAll('font').forEach(font => {
    const span = doc.createElement('span');
    if (font.getAttribute('face')) span.style.fontFamily = font.getAttribute('face');
    if (font.getAttribute('color')) span.style.color = font.getAttribute('color');
    const legacySizes = { '1':'10px', '2':'13px', '3':'16px', '4':'18px', '5':'24px', '6':'32px', '7':'48px' };
    if (legacySizes[font.getAttribute('size')]) span.style.fontSize = legacySizes[font.getAttribute('size')];
    span.innerHTML = font.innerHTML;
    font.replaceWith(span);
  });

  const cleanChild = child => {
    if (child.nodeType === 8) { child.remove(); return; }
    if (child.nodeType !== 1) return;
    if (!ALLOWED_TAGS.has(child.tagName)) {
      const parent = child.parentNode;
      const nodes = [...child.childNodes];
      child.replaceWith(...nodes);
      nodes.forEach(cleanChild);
      return;
    }
    [...child.attributes].forEach(attr => {
      const name = attr.name.toLowerCase();
      if (name === 'style') {
        const styles = [...child.style].filter(key => ALLOWED_STYLES.has(key)).map(key => key + ':' + child.style.getPropertyValue(key)).join(';');
        if (styles) child.setAttribute('style', styles); else child.removeAttribute('style');
      } else if (name === 'class') {
        const classes = attr.value.toLowerCase().split(/\\s+/);
        if (child.tagName === 'P' && classes.includes('story-scene-break')) {
          child.setAttribute('class', 'story-scene-break');
        } else {
          if (classes.some(value => /(^|[-_])italic(s)?($|[-_])|(^|[-_])emphasis($|[-_])/.test(value))) child.style.fontStyle = 'italic';
          if (classes.some(value => /(^|[-_])(bold|strong)($|[-_])/.test(value))) child.style.fontWeight = '700';
          if (classes.some(value => /(^|[-_])underline($|[-_])/.test(value))) child.style.textDecoration = 'underline';
          child.removeAttribute('class');
        }
      } else if (child.tagName === 'A' && name === 'href') {
        try { const url = new URL(attr.value, window.location.origin); if (!['http:','https:','mailto:'].includes(url.protocol)) child.removeAttribute('href'); else child.setAttribute('rel','noopener noreferrer'); } catch { child.removeAttribute('href'); }
      } else if ((child.tagName === 'IMG' && (name === 'src' || name === 'alt' || name === 'title')) || ((child.tagName === 'TH' || child.tagName === 'TD') && (name === 'colspan' || name === 'rowspan' || name === 'scope'))) {
        if (name === 'src') { try { const url = new URL(attr.value, window.location.origin); if (url.protocol !== 'https:') child.removeAttribute('src'); } catch { child.removeAttribute('src'); } }
      } else if (!(child.tagName === 'A' && name === 'target')) child.removeAttribute(attr.name);
    });
    [...child.childNodes].forEach(cleanChild);
  };
  [...doc.body.childNodes].forEach(cleanChild);
  return doc.body.innerHTML;
}
