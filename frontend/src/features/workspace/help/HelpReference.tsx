// Captured from the local OTB database on 2026-11-24: starting position, five moves,
// descendants folded, zoom 1, pixel density 2. Tree colors refreshed 2026-12-04.
// Root: 10,294,472 games.
// e4: 5,188,473 games; White 1,984,288, draws 1,562,285, Black 1,641,900.
import treeLight from './assets/starting-tree-light.png';
import treeDark from './assets/starting-tree-dark.png';
import rowLight from './assets/e4-row-light.png';
import rowDark from './assets/e4-row-dark.png';

export default function HelpReference() {
  return (
    <>
      <section className="gt-help-section" aria-labelledby="help-tree-example-title">
        <h3 id="help-tree-example-title">Explore the tree</h3>
        <figure className="gt-help-example" aria-labelledby="help-tree-example-title">
          <picture>
            <source media="(prefers-color-scheme: dark)" srcSet={treeDark} />
            <img
              src={treeLight}
              width={206}
              height={233}
              alt="Starting-position tree with Start selected and branches for c4, d4, e4, Nf3, and f4."
            />
          </picture>
          <figcaption>
            <p>The tree shows how openings branch into different move orders.</p>
            <p>
              Thicker lines mean more common moves. By default, color shows how the recorded win gap
              changes from the parent position. Blue shifts toward White, pink toward Black. Little
              or no change looks gray.
            </p>
            <p>
              Here, e4 was played in 50.4% of games. White’s lead over Black narrows from +7.6
              percentage points at Start to +6.6 after e4. That one-point shift toward Black gives
              e4 a faintly pink line. Choose Equal wins under Color vs. in Options and the same line
              turns blue because White still wins more often.
            </p>
            <p>
              Select a move to explore that position. Hover over a move or line to preview it
              without changing your selection.
            </p>
          </figcaption>
        </figure>
      </section>

      <section className="gt-help-section" aria-labelledby="help-next-moves-title">
        <h3 id="help-next-moves-title">Next moves</h3>
        <p>
          Next moves lists recorded replies, with how often each was played and a breakdown of White
          wins, draws, and Black wins. Select a move to play it and continue exploring.
        </p>
        <figure className="gt-help-example" aria-labelledby="help-next-moves-title">
          <picture>
            <source media="(prefers-color-scheme: dark)" srcSet={rowDark} />
            <img
              src={rowLight}
              width={295}
              height={58}
              alt="The e4 entry in Next moves, with its game count, frequency, and result bar."
            />
          </picture>
          <figcaption>
            <p>A win rate is wins as a percentage of all games, including draws.</p>
            <p>
              Subtract Black’s win rate from White’s to get the win gap. For e4:
              <br />
              <strong>38.2% − 31.6% ≈ +6.6 percentage points</strong>
            </p>
          </figcaption>
        </figure>
        <p>
          These are recorded results, not evaluations or predictions. Small samples can be
          misleading.
        </p>
      </section>

      <section className="gt-help-section" aria-labelledby="help-options">
        <h3 id="help-options">Sources and filters</h3>
        <p>
          Open Options to choose Tournament (OTB) or Online games. The source applies to both the
          tree and Next moves.
        </p>
        <p>
          Tree filters control which branches appear automatically. Min play % sets the minimum move
          frequency. Max moves limits the number of moves shown per position. Set it to 0 to show
          every move that meets the minimum.
        </p>
        <p>
          Next moves still lists all recorded moves. Filtering doesn’t change move frequencies or
          win rates.
        </p>
      </section>

      <section className="gt-help-section" aria-labelledby="help-tools">
        <h3 id="help-tools">Engine and Theory</h3>
        <p>
          Engine analyzes the current position and suggests moves. Scores are measured in pawns:
          positive favors White, negative favors Black. M indicates mate in the shown number of
          moves. A dashed outline marks the engine’s suggested move if it is visible in the tree.
          Pause stops analysis and keeps the current result visible.
        </p>
        <p>
          Hover or tap a suggested move to preview it without changing your selected position. With
          keyboard focus in the suggested line, use <kbd>←</kbd> / <kbd>→</kbd> to step through
          moves, or <kbd>Home</kbd> / <kbd>End</kbd> to jump to the first or last move.
        </p>
        <p>Theory shows opening notes for the current position, with a link to the source.</p>
      </section>

      <section className="gt-help-section" aria-labelledby="help-keyboard">
        <h3 id="help-keyboard">Keyboard shortcuts</h3>
        <table className="gt-help-shortcuts" aria-label="Keyboard shortcuts">
          <tbody>
            <tr>
              <th scope="row">Previous / next move</th>
              <td>
                <kbd>←</kbd> / <kbd>→</kbd> or <kbd>H</kbd> / <kbd>L</kbd>
              </td>
            </tr>
            <tr>
              <th scope="row">Previous / next branch</th>
              <td>
                <kbd>↑</kbd> / <kbd>↓</kbd> or <kbd>K</kbd> / <kbd>J</kbd>
              </td>
            </tr>
            <tr>
              <th scope="row">Show / hide Engine</th>
              <td>
                <kbd>E</kbd>
              </td>
            </tr>
            <tr>
              <th scope="row">Show / hide Theory</th>
              <td>
                <kbd>T</kbd>
              </td>
            </tr>
            <tr>
              <th scope="row">Dismiss preview or close the focused tool</th>
              <td>
                <kbd>Esc</kbd>
              </td>
            </tr>
          </tbody>
        </table>
        <p>Outside the tools, Escape closes Theory first, then Engine.</p>
      </section>
    </>
  );
}
