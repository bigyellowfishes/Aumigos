# Bat signals (audience research and targeting)

| File | What it is | Who made it |
|---|---|---|
| `BR_bat_signals_agent_research_2026-12-22.csv` | Brazil audience research, 14 rows | Claude, from web searches: news, studies, platform pages and a few community threads. Not interviews or a community survey |
| `EN_bat_signals_agent_research_2026-12-22.csv` | English-speaking audience research, 14 rows | Claude, same method |
| `targeting.json` | The one source for the guide and the lists. Edit this, then rebuild | Built from the research |
| `targeting-guide/` | The guide page (`index.html`), its logo, paw icon and font (Fredoka, with its licence) | Built |
| `targeting-lists/` | Upload-ready CSVs, one item per line: TikTok hashtags, Google search terms, apps and URLs. `all_targeting_lists.csv` has everything with its market, group and English meaning | Built |

There is no owner research file yet. If the team does its own community research, add it here unchanged and rebuild.

**How the research was made.** Each evidence cell starts with its source type: `[ARTICLE]`, `[STUDY]`, `[PLATFORM DATA]` or `[MEMBER]` (a post in a community thread). Brazilian terms are quoted with their English meaning. "Row N" in the guide counts the header as row 1.

**Rebuild:** `python tools/targeting_guide/build.py marketing/bat-signals` from the ad playbook. The Aumigos guide uses a pastel copy of the playbook's template; ask Claude to rebuild with it, or the page comes out in the playbook's default dark style.

Markets: Brazil (pt-br) first, then English-speaking.
