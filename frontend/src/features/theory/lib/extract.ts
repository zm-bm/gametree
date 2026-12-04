import { ALLOWED_INLINE_TAGS, STOP_HEADINGS } from '@/features/theory/lib/constants';
import type { TheorySnippet } from '@/features/theory/types';

const cleanText = (text: string) =>
  text
    .replace(/\[edit(?: source| \| edit source)?\]/gi, '')
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const ignoredClasses = [
  'toc',
  'mw-empty-elt',
  'thumb',
  'hatnote',
  'metadata',
  'navbox',
  'ambox',
  'infobox',
  'shortdescription',
  'mw-references-wrap',
  'reflist',
  'noprint',
];

const excludedTags = new Set([
  'TABLE',
  'FIGURE',
  'NAV',
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'MATH',
  'FORM',
]);

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function sanitize(element: Element, isList: boolean) {
  const clone = element.cloneNode(true) as Element;

  clone
    .querySelectorAll(
      'sup, .reference, .mw-editsection, .mw-editsection-bracket, .mw-editsection-like, .mw-cite-backlink, .error, script, style, iframe, object, embed, svg, math, table, form, input, button',
    )
    .forEach((node) => node.remove());
  clone
    .querySelectorAll(ignoredClasses.map((name) => `.${name}`).join(','))
    .forEach((node) => node.remove());

  const allowed = new Set([...ALLOWED_INLINE_TAGS, ...(isList ? ['UL', 'OL', 'LI', 'P'] : [])]);

  for (const node of [...clone.querySelectorAll('*')].reverse()) {
    if (!allowed.has(node.tagName)) {
      node.replaceWith(...node.childNodes);
    } else {
      [...node.attributes].forEach((attribute) => node.removeAttribute(attribute.name));
    }
  }

  // Keep text boundaries between adjacent list items and line breaks as well as HTML structure.
  clone
    .querySelectorAll('li, p, br')
    .forEach((node) => node.after(clone.ownerDocument.createTextNode(' ')));

  return {
    text: cleanText(clone.textContent ?? ''),
    html: isList
      ? `<${clone.tagName.toLowerCase()}>${clone.innerHTML}</${clone.tagName.toLowerCase()}>`
      : clone.innerHTML.trim(),
  };
}

export function extractTheorySnippets(html: string): TheorySnippet[] | null {
  if (!html) {
    return null;
  }

  const parsedDocument = new DOMParser().parseFromString(html, 'text/html');
  const root = parsedDocument.querySelector('.mw-parser-output');

  if (!root) {
    return null;
  }

  const snippets: TheorySnippet[] = [];
  const seen = new Set<string>();
  let stopped = false;

  const visit = (element: Element) => {
    if (
      stopped ||
      excludedTags.has(element.tagName) ||
      ignoredClasses.some((name) => element.classList.contains(name))
    ) {
      return;
    }

    let heading: Element | null = null;

    if (/^H[1-6]$/.test(element.tagName)) {
      heading = element;
    } else if (element.classList.contains('mw-heading')) {
      heading = element.querySelector('h1,h2,h3,h4,h5,h6');
    }

    if (heading) {
      const level = Number(heading.tagName[1]);

      if (level === 1) {
        return;
      }

      const text = sanitize(heading, false).text;

      if (STOP_HEADINGS.has(text.toLowerCase())) {
        stopped = true;
        return;
      }

      if (text && !seen.has(`h:${text}`)) {
        seen.add(`h:${text}`);
        snippets.push({
          kind: 'heading',
          level: level as TheorySnippet['level'],
          text,
          html: escapeHtml(text),
        });
      }

      return;
    }

    const isList = element.tagName === 'UL' || element.tagName === 'OL';

    if (element.tagName === 'P' || isList) {
      const snippet = sanitize(element, isList);
      const wordCount = snippet.text.split(' ').filter(Boolean).length;
      const hasEnoughText = isList ? wordCount >= 3 : wordCount >= 8 && snippet.text.length >= 56;

      if (hasEnoughText && !seen.has(`p:${snippet.text}`)) {
        seen.add(`p:${snippet.text}`);
        snippets.push({ kind: isList ? 'list' : 'paragraph', ...snippet });
      }

      return;
    }

    // A wrapper containing a board/table can also contain useful prose. Skip only the table subtree.
    [...element.children].forEach(visit);
  };

  [...root.children].forEach(visit);

  while (snippets.at(-1)?.kind === 'heading') {
    snippets.pop();
  }

  return snippets.some((snippet) => snippet.kind !== 'heading') ? snippets : null;
}
