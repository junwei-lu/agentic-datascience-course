# Agentic Data Science — course project (Codex)

This is your working folder for the course. You (the agent) help analyse the
**NYC yellow-taxi + weather** slice exactly as the lessons do.

## The data

Lives in `./data/` after the learner runs `python3 get_data.py` (one command,
no API keys). The fixed course slice:

- `yellow_tripdata_2024-02.parquet`, `…-03.parquet`, `…-06.parquet` — trip records.
- `taxi_zone_lookup.csv` — `LocationID` → zone/borough names.
- `taxi_zones.zip` — zone geometry (shapefile) for maps.
- `weather_hourly_nyc.json` — Open-Meteo hourly weather for NYC.

If `./data/` is empty, run `python3 get_data.py`. To verify it's intact:
`python3 get_data.py --check`.

## Conventions

- **Query Parquet with DuckDB**, don't load whole files into pandas. Prefer
  `read_parquet('data/…')` and push filters/aggregations into SQL.
- **Known gotcha (this is a real lesson, not a trap):** the `airport_fee`
  column is lower-case in `2024-02` but `Airport_fee` (capital A) from
  `2024-03` on. Any query spanning months must normalise the casing, or the
  column reads as NULL for half the data. Surface this rather than silently
  coalescing it.
- **Joins:** join trips to zones on `LocationID` only — never a spatial join.
  Geometry is for drawing, not for matching.
- **Weather:** timestamps are UTC; derive local time before joining to trips
  (the spring-forward hour does not exist; the panel keeps zero cells).

## Working agreement

- When a request is ambiguous or a result looks surprising, **report what you
  found and ask** before acting — don't paper over data-quality problems.
- Keep analysis reproducible: committed scripts + DuckDB queries over the raw
  Parquet, so any figure can be regenerated from `data/`.
- Write findings as you go; a quiet, honest "this didn't work" is a result.

(Claude Code users: an equivalent `CLAUDE.md` carries the same context.)
