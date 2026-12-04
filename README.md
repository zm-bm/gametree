# Gametree

Explore chess openings as an interactive move tree. Compare recorded results,
play through variations, and open Stockfish analysis or Wikibooks notes.

[Live demo](https://gametree.zmbm.dev)

<img src="frontend/public/gametree-desktop.png" width="720" alt="Chessboard and next-move statistics beside an interactive opening tree.">

Screenshot from this branch; the live site may show an earlier version.

Edge width shows move frequency. Color shows White win percentage minus Black win
percentage, with draws included in the totals. These are recorded results, not
predictions; sample size and the selected dataset matter.

## Development

```bash
docker compose up --build
```

The frontend runs at `http://localhost:5173` and the API at `http://localhost:8080`.
Use `FRONTEND_PORT=5174 docker compose up --build` if port 5173 is taken.

To run the frontend on your host with the backend already running:

```bash
cd frontend
npm ci
npm run dev
```

## Checks

```bash
cd frontend
npm run test:single
npm run build
npm run lint
npm run test:browser
```

Backend tests: `cd backend && make test`.

## Project Layout

- [frontend/](frontend/README.md) — React/Vite app, architecture, and test commands.
- [backend/](backend/README.md) — FastAPI, RocksDB, and game-data ingestion.
- [infra/](infra/README.md) — AWS infrastructure and deployment notes.
- [scripts/](scripts/) — Setup and deployment scripts.

## License

MIT. See [LICENSE](LICENSE).
