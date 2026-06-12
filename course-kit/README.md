# Agentic Data Science — Starter Kit

Everything you need to follow the course hands-on. The lessons analyse a fixed
slice of **NYC yellow-taxi trips + NYC weather**; this kit gets you that exact
data in one command and hands your agent (Claude Code or Codex) the context it
needs.

## Get the data (pick one)

**1 — One command (recommended).** Python 3.9+, no `pip install`, no API keys:

```sh
python3 get_data.py
```

Downloads the ~170 MB slice into `./data/` and verifies every file's SHA-256
against the pinned course checksums (so you have byte-for-byte the data the
figures were built on). Safe to re-run; `--check` verifies without downloading.

Don't even want to clone this kit? The script is served by the site:

```sh
curl -O https://junwei-lu.github.io/agentic-datascience-course/get_data.py
python3 get_data.py
```

**2 — No download at all (quick look).** If you have [DuckDB](https://duckdb.org),
query the Parquet straight from its public URL — DuckDB range-reads, pulling
only what it needs:

```sh
duckdb -c "SELECT count(*) FROM 'https://d37ci6vzurychx.cloudfront.net/trip-data/yellow_tripdata_2024-03.parquet'"
```

Great for the read-only exploration lessons; switch to option 1 for real work.

**3 — Let the agent do it (the course's own subject).** This kit ships a
`CLAUDE.md` / `AGENTS.md` that knows the dataset. Open the folder in Claude
Code or Codex and just ask:

> Set up the course data, then verify it's intact.

## What you get in `./data/`

| File | What it is | Used by |
|---|---|---|
| `yellow_tripdata_2024-02.parquet` | trips, Feb 2024 | Unit A cleaning · Unit C schema-drift pair |
| `yellow_tripdata_2024-03.parquet` | trips, Mar 2024 | Unit C drift pair · the zone-hour panel |
| `yellow_tripdata_2024-06.parquet` | trips, Jun 2024 | a clean summer month (Units D–F) |
| `taxi_zone_lookup.csv` | `LocationID` → zone/borough | the C3 warehouse join |
| `taxi_zones.zip` | zone geometry (shapefile) | the Expedition Atlas map |
| `weather_hourly_nyc.json` | Open-Meteo hourly weather | the demand model |

~10.1 M raw trip rows; the casing of `airport_fee` deliberately changes between
Feb and Mar 2024 — that's a real lesson, handled in Unit C.

## Then what?

Follow the course at **https://junwei-lu.github.io/agentic-datascience-course/**.
Most of the analysis needs only DuckDB:

```sh
pip install duckdb      # or: uv sync --extra analysis
duckdb -c "SELECT count(*) FROM 'data/yellow_tripdata_2024-03.parquet'"
```

## Sources & licence

NYC TLC Trip Record Data — public and redistributable
(https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page). Weather by
**Open-Meteo.com**, CC-BY 4.0. This kit's code is part of the course materials.
