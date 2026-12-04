import { describe, expect, it } from 'vitest';

import { extractTheorySnippets } from '@/features/theory/lib/extract';

describe('extractTheorySnippets', () => {
  it('returns null for empty html or missing parser root', () => {
    expect(extractTheorySnippets('')).toBeNull();
    expect(extractTheorySnippets('<div><p>no parser output root</p></div>')).toBeNull();
  });

  it('extracts readable paragraphs and ignores short/unreadable content', () => {
    const html = `
      <div class="mw-parser-output">
        <p>Too short.</p>
        <p>
          White often fights for central squares with flexible pawn and piece development,
          aiming for long-term pressure while keeping multiple plans available.
        </p>
      </div>
    `;

    const snippets = extractTheorySnippets(html);

    expect(snippets).not.toBeNull();
    expect(snippets).toHaveLength(1);
    expect(snippets?.[0].kind).toBe('paragraph');
    expect(snippets?.[0].text).toContain('White often fights for central squares');
  });

  it('ignores h1 headings and keeps h2+ headings with sanitized inline emphasis', () => {
    const html = `
      <div class="mw-parser-output">
        <div class="mw-heading mw-heading1">
          <h1 id="Closed_Sicilian">Closed Sicilian</h1>
          <span class="mw-editsection">
            [<a href="/edit">edit</a>]
          </span>
        </div>
        <div class="mw-heading mw-heading2">
          <h2 id="Closed_Sicilian_Plans">Closed Sicilian Plans</h2>
          <span class="mw-editsection">
            [<a href="/edit">edit</a>]
          </span>
        </div>
        <p>
          White can choose <strong><a href="/wiki/line">c4</a></strong> and Black may answer
          with <em>...d5</em> setups in many structures.
        </p>
      </div>
    `;

    const snippets = extractTheorySnippets(html);

    expect(snippets).not.toBeNull();

    expect(
      snippets?.some((snippet) => snippet.kind === 'heading' && snippet.text === 'Closed Sicilian'),
    ).toBe(false);
    expect(
      snippets?.some(
        (snippet) => snippet.kind === 'heading' && snippet.text === 'Closed Sicilian Plans',
      ),
    ).toBe(true);

    const paragraph = snippets?.find((snippet) => snippet.kind === 'paragraph');

    expect(paragraph).toBeDefined();
    expect(paragraph?.html).toContain('<strong>c4</strong>');
    expect(paragraph?.html).toContain('<em>...d5</em>');
    expect(paragraph?.html).not.toContain('<a');
    expect(paragraph?.html.toLowerCase()).not.toContain('edit');
  });

  it('returns null when no readable paragraphs are found', () => {
    const html = `
      <div class="mw-parser-output">
        <h2>Table</h2>
        <table><tr><td>data</td></tr></table>
      </div>
    `;

    expect(extractTheorySnippets(html)).toBeNull();
  });

  it('keeps neighboring prose, nested headings, lists and emphasis in document order', () => {
    const snippets = extractTheorySnippets(
      `<div class="mw-parser-output">
      <div><table><tr><td>diagram text</td></tr></table>
        <p>White develops naturally while keeping several useful plans available in the center.</p>
      </div>
      <h2>Plans <span class="mw-editsection">[edit source]</span></h2>
      <ul><li>Develop the <em>knight</em>.</li><li>Prepare the central break.</li></ul>
      <h3>Alternatives</h3>
      <ol start="5"><li>Castle before opening the center.</li><li>Trade the active bishop.</li></ol>
      <nav><p>This navigation paragraph is long enough but must not appear in the note.</p></nav>
      <h2>References</h2><ul><li>A source that must be omitted.</li></ul>
    </div>`,
    );

    expect(snippets?.map(({ kind, level }) => [kind, level])).toEqual([
      ['paragraph', undefined],
      ['heading', 2],
      ['list', undefined],
      ['heading', 3],
      ['list', undefined],
    ]);
    expect(snippets?.[1].text).toBe('Plans');
    expect(snippets?.[2].html).toContain('<em>knight</em>');
    expect(snippets?.[2].text).toBe('Develop the knight. Prepare the central break.');
    expect(snippets?.[4].html).toContain('<ol>');
    expect(JSON.stringify(snippets)).not.toMatch(
      /diagram text|navigation paragraph|edit source|A source/,
    );
  });

  it('removes executable markup and editing artifacts without losing adjacent prose', () => {
    const snippets = extractTheorySnippets(
      `<div class="mw-parser-output"><p onclick="alert(1)">
      White can <strong style="color:red" onclick="alert(1)">develop</strong> the knight
      <a href="javascript:alert(1)">with tempo</a> before choosing the central pawn structure.
      <script>alert(1)</script><img src="x" onerror="alert(1)"><sup class="reference">[1]</sup>
      <span class="mw-editsection">edit</span>
    </p></div>`,
    );

    expect(snippets?.[0].html).toContain('<strong>develop</strong>');
    expect(snippets?.[0].text).toContain('with tempo');
    expect(JSON.stringify(snippets)).not.toMatch(
      /alert|onclick|onerror|javascript|<a|<img|\[1\]|edit/,
    );
  });
});
