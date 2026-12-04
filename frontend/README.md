# Gametree Frontend

React/Vite opening explorer. See the [project introduction](../README.md) for a
screenshot and [live demo](https://gametree.zmbm.dev).

## Development

Use Node 22 (CI) or Node 24 and the committed npm lockfile.

```bash
npm ci
npm run dev
```

The development server proxies `/api/*` to `http://localhost:8080`. Start the
backend separately or use Docker Compose from the repository root. Set
`VITE_DEV_API_PROXY_TARGET` to use another backend. `npm run build` and
`npm run preview` serve the built app locally with the same proxy and isolation headers.

## Checks

```bash
npm run test:single
npm run build
npm run lint
npm run format:check
npx playwright install chromium
npm run test:browser
```

Use `npm run format` to format maintained code. Prettier owns formatting; ESLint
checks correctness. Keep meaningful whitespace and explain unusual safeguards
rather than obvious operations.

Unit tests live beside their owner. Browser specs are grouped by feature under
`e2e/`; fixtures own setup and network defaults, while `support/` provides small
interaction helpers. Keep assertions in the tests.

Test state, requests, calculations, keyboard/focus behavior, and usable interactions.
Geometry checks protect things such as hit targets, scrolling, camera clearance,
and stable board input. Cosmetic colors, fonts, borders, and spacing belong in
visual review. Responsive journeys cover seven sizes plus focused boundary cases;
themes do not multiply otherwise identical tests.

Browser tests start an isolated Vite server on `127.0.0.1:4173` with a separate
cache. They use fixture responses for opening data and Wikibooks, plus one real
Stockfish worker check. Failures retain traces and screenshots in `test-results/`.
Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an existing Chrome installation.
Avoid editing frontend code during a browser run: Vite can reload tested pages.

```bash
# Run one feature or check for unit-test ordering leaks.
npm run test:browser -- e2e/board/board.spec.ts
npm run test:single -- --sequence.shuffle --sequence.seed=20261121

# Optional tree measurements and growing-map journeys.
npm run test:benchmark
npm run test:browser -- --grep 'growing map'
```

Benchmarks measure preparation, layout, and culling, excluding React rendering and
paint. Physical-phone and Safari/trackpad checks remain manual follow-ups.

## Frontend Organization

| Owner | Responsibility |
| --- | --- |
| `src/app` | Composition, store construction, browser services, and teardown. |
| `features/exploration` | Position records, navigation, filters, previews, history, and Next moves. |
| `features/tree` | Shared geometry, camera, culling, focus, and map controls. |
| `features/board` | Chessground lifecycle, resizing, and promotion. |
| `features/engine` | Lazy Stockfish client, analysis state, parsing, and display. |
| `features/theory` | Position-matched Wikibooks lookup, sanitized notes, and reader. |
| `features/workspace` | Responsive composition, tools, keyboard commands, and Help. |
| `shared` | Chess utilities, opening-book lookup, and shared hooks. |

The selected route determines the board position and queries. Retained exploration
outlives request caching; hover previews have separate ownership and never commit
navigation. A preview request stays active when its position is selected.

One memoized layout serves the tree, camera, focus, and minimap. Culling affects
rendering, not recorded exploration. Manual camera movement remains distinct from
navigation, and responsive composition preserves the board instance.

The store receives an engine service and exposes disposal for requests, listeners,
timers, and the worker. Stockfish output has no request identifier: stopped searches
must drain before replacements start. Keep those lifecycle safeguards and the
modal/focus recovery behavior when changing component ownership.

## Acknowledgments

- [chessground](https://github.com/lichess-org/chessground) - Chess board
- [chess.js](https://github.com/jhlywa/chess.js/tree/master) - Chess logic
- [Stockfish](https://github.com/official-stockfish/Stockfish) - Chess engine
- [Lumbra's GigaBase](https://lumbrasgigabase.com/) - Game data
- [visx](https://airbnb.io/visx/) - React/D3 primitives

## License

MIT. See [LICENSE](../LICENSE).
