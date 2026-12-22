# Bat signals (audience research and targeting): private

This folder is ignored by git (see the repo's top-level `.gitignore`), so it stays on this computer while the repo is public. Share it with the ad team directly.

| File | What it is | Who made it |
|---|---|---|
| `BR_bat_signals_agent_research_2026-12-22.csv` | Brazil audience research, 14 rows | Claude, from web searches: news, studies, platform pages and a few community threads. Not interviews or a community survey |
| `EN_bat_signals_agent_research_2026-12-22.csv` | English-speaking audience research, 14 rows | Claude, same method |
| `targeting.json` | The one source for the guide and the lists. Edit this, then rebuild | Built from the research |
| `targeting-guide/` | The guide page (`index.html`), its logo, paw icon and font (Fredoka, with its licence) | Built |
| `targeting-lists/` | Upload-ready CSVs, one item per line. `all_targeting_lists.csv` has everything with its market, group and English meaning | Built |

Each evidence cell starts with its source type: `[ARTICLE]`, `[STUDY]`, `[PLATFORM DATA]` or `[MEMBER]`. "Row N" in the guide counts the header as row 1. The guide uses a pastel copy of the playbook's template.
