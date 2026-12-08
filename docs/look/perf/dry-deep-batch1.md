# Dry Deep draw budget

Both views pass. The worst phone frame drew 219 times against a ceiling of 280. The worst desktop frame drew 334 times against 380. Peak triangle counts were 379,685 on phone and 523,338 on desktop, within the 1.0M and 1.65M limits.

## Per-pass measurements

Before is `6cbdeb2`. After is `ba0fc49`. Each cell gives **draws / triangles**. The budget tool settled each view for 90 frames and recorded maxima over the next 24. The shadow column counts a shadow redraw, including on phone where the sun updates every other frame.

| Tier | View | Build | Main | Sun shadow | Post | Full frame |
|---|---|---|---:|---:|---:|---:|
| phone | Lanternroot | Before | 236 / 415,208 | 66 / 74,384 | 7 / 7 | 309 / 489,599 |
| phone | Lanternroot | After | 161 / 302,652 | 50 / 64,936 | 7 / 7 | 218 / 367,595 |
| phone | Throne of Tides | Before | 241 / 403,878 | 68 / 79,604 | 7 / 7 | 316 / 483,489 |
| phone | Throne of Tides | After | 175 / 318,504 | 37 / 61,174 | 7 / 7 | 219 / 379,685 |
| desktop | Lanternroot | Before | 371 / 555,102 | 66 / 74,384 | 6 / 6 | 443 / 629,492 |
| desktop | Lanternroot | After | 278 / 431,206 | 50 / 64,936 | 6 / 6 | 334 / 496,148 |
| desktop | Throne of Tides | Before | 377 / 543,678 | 68 / 79,604 | 6 / 6 | 451 / 623,288 |
| desktop | Throne of Tides | After | 285 / 462,158 | 37 / 61,174 | 6 / 6 | 328 / 523,338 |

Both production builds ran on port 5431 in headless agent-browser. The budget tool used its pinned resolution, 402 × 874 at DPR 2 with `?tier=phone&touch`, and 1440 × 900 at DPR 1 with `?tier=desktop`. These are browser tier measurements. Running the final build with `?nocull=scatter` reproduced every baseline draw and triangle count in the table.

## Golden frames

Normalized RMSE from `magick compare -metric RMSE` on the full 1440 × 900 JPEGs. A and B are independent media-kit shoots of the baseline commit. The last column compares A with the first shoot of the final build.

| Desktop frame | Before A vs. B | Before A vs. after |
|---|---:|---:|
| lanternroot-d | 0 | 0 |
| throne-of-tides-d | 0 | 0 |
| dry-deep-ceiling-d | 0 | 0 |
| castaway-camp-d | 0 | 0.00576406 |

All four are below 0.01. The camp difference is localized to small details around the figures and distant highlights in the amplified diff. A repeat camp capture with culling enabled matched a capture with `?nocull=scatter` exactly (RMSE 0). Those two captures each differed from baseline A by 0.00362830.

## Changes

- `src/render/scatter.ts:240` computes conservative bounds for each scatter variant, including the wind displacement and near-camera flattening used by its material.
- `src/render/scatter.ts:255` combines non-shadow-casting instances of each geometry variant into one draw per layer. It checks the original chunk gates and each instance against the camera frustum, and uploads changed matrix and color slots together.
- `src/render/scatter.ts:395` provides the `?nocull=scatter` control. At `src/render/scatter.ts:433`, a casting chunk checks its instances against the frustum supplied by each pass. An off-camera object can still cast into the sun's single shadow map.
- `src/render/scatter.ts:462` retains the original chunk distance calculation for both individual and combined draws. The optimization applies to the lower and root layers.

The intermediate change that only rejected empty chunks reached 245 and 242 phone draws at Lanternroot and the Throne, respectively. Desktop still required 393 and 384 draws. Combining the non-casting detail supplied the remaining desktop savings.

## Verification

`npx tsc --noEmit` passed. `npx vitest run` passed all 395 tests in 29 files. All requested captures and measurements completed. Raw measurements and images are in the worktree's ignored `shots/astra-batch1/` directory under `before.json`, `final.json`, `before-a/`, `before-b/`, and `final/`.

To reproduce on port 5431 with a production build served there, run these commands in the worktree.

```sh
export AGENT_BROWSER_ARGS="--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --use-mock-keychain --password-store=basic --mute-audio"
export AGENT_BROWSER_HEADED=false MEDIA_SESSION=astra1 BUDGET_SESSION=astra1-budget
node tools/look/budget.mjs --url http://127.0.0.1:5431/ --tiers phone,desktop --views lanternroot,throne
node tools/media/shoot.mjs --url http://127.0.0.1:5431 --workers 1 --view d --out shots/astra-batch1/repro golden/lanternroot golden/throne-of-tides golden/dry-deep-ceiling golden/castaway-camp
```
