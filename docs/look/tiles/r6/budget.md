# Tiles round 6: budget

`tools/look/budget.mjs`, worst frame of each view. Shader arithmetic in
`tiles.ts` only: no new draws, triangles or texture fetches.

Before (50d2f82):

| Tier  | View          | Main d | Main t | Shd d | Shd t | All d | All t |
|-------|---------------|-------:|-------:|------:|------:|------:|------:|
| phone | camp-chase    |    159 |   424k |    70 |  171k |   236 |  595k |
| phone | whole-zone    |    125 |   511k |    61 |  159k |   193 |  670k |
| desk  | camp-chase    |    200 |   726k |    79 |  283k |   286 | 1.01M |
| desk  | whole-zone    |    190 |   698k |    68 |  195k |   265 |  893k |

After:

| Tier  | View          | Main d | Main t | Shd d | Shd t | All d | All t |
|-------|---------------|-------:|-------:|------:|------:|------:|------:|
| phone | camp-chase    |    158 |   424k |    70 |  171k |   235 |  595k |
| phone | whole-zone    |    124 |   511k |    61 |  159k |   192 |  670k |
| desk  | camp-chase    |    201 |   726k |    79 |  283k |   287 | 1.01M |
| desk  | whole-zone    |    191 |   698k |    68 |  195k |   266 |  893k |
