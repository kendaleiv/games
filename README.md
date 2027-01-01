# Games

Eleven browser games in one place. Choose a game from the [GitHub Pages menu](https://kendaleiv.github.io/games/).

- [Panda's Race Road](./pandas-race-road/) — Pick your driver and steer an auto-accelerating kart past bamboo on a 3D rainbow road.
- [Bamboo Race](./bamboo-race/) — Choose a racer and the Rainbow Race or Jungle Race, then jump over bamboo to beat the bunny.
- [Carrot Stung by a Bee](./carrot-stung-by-a-bee/) — Wake in bed with the Queen, explore the woods, and hold at a triangle stage.
- [Gobble Gobble Turkey](./gobble-gobble-turkey/) — Help a speedy pig jump over holes and beat the turkeys to the golden key.
- [Grass Adventure](./grass-adventure/) — Explore a top-down pixel-art world inspired by a child's dictated adventure.
- [Porcupine Spikey — Cave Adventure](./porcupine-spikey/) — Choose a character and platform through underground caves.
- [Panda's Hideout](./pandas-hideout/) — Play as a panda, skunk, or pig in one introductory bamboo rainforest level with platforms and lasers.
- [Get the Wooley Mammoth Out of Magic Claw](./get-the-wooley-mammoth-out-of-magic-claw/) — Choose Mama Mammoth, Piggy, Kitty, or Otter for a different story and rescue target. Use the arrow keys or touch controls to rescue one little one per level in 100 seconds, then help the family leave the store.
- [Get Sweetheart Out of Magic Claw](./get-sweetheart-out-of-magic-claw/) — Rescue Sweetheart the panda or Bamboo the stalk past rainbow stars and rainbows across ten timed levels.
- [Woolly Mammoth Rescue](./woolly-mammoth-rescue/) — As Mama Woolly Mammoth, get laser eyes from a magic gem, dodge skeletons, a sword guy, barrels, and hidden falling rocks, press the green, purple, and rainbow switches, then jump on Will the dragon three times to free three babies. Turn your phone sideways to keep the game and touch controls on screen without scrolling.
- [Groundhogs Winner Trophy](./groundhogs-winner-trophy/) — Race as Spikey the porcupine, Baby Piggy, or Hamster against one randomly chosen rival. The kart accelerates automatically; steer with the on-screen stick or left/right arrows. Choose a desert, grassland, neighborhood, or random track.

Each folder preserves the original game's files, including its README, license, and any tests. The nested workflows are kept for reference; only the root workflows run here.

## Play and test locally

From the repository root, run `python3 -m http.server 8000` and open <http://localhost:8000/>.
No build or package installation is required. To run the included tests with Node.js 22 (the version used in CI):

```sh
(cd gobble-gobble-turkey && node --test tests/game.test.cjs)
(cd grass-adventure && npm test)
node --test pandas-hideout/tests/game.test.cjs
node --test porcupine-spikey/tests/game.test.cjs
node --test get-the-wooley-mammoth-out-of-magic-claw/tests/game.test.mjs
node --test get-sweetheart-out-of-magic-claw/tests/game.test.mjs
node --test carrot-stung-by-a-bee/tests/game.test.mjs
node --test woolly-mammoth-rescue/tests/game.test.mjs
node --test groundhogs-winner-trophy/tests/race.test.mjs
node --test bamboo-race/tests/game.test.mjs
node --test pandas-race-road/tests/game.test.mjs
```

Porcupine Spikey and Panda's Hideout have independent test suites and game-specific expectations. Only the browser-simulation harness in `test/platformer-harness.cjs` is shared infrastructure; neither suite loads or compares against the other game. Keep gameplay regression tests local to each game as they evolve.

## Playability and difficulty coverage

Tests cover full input-driven wins with hazards intact, controls, collisions, progression, saves, retries, and display-rate behavior. They do not enforce fixed obstacle counts, identical end scores, or difficulty budgets. Winning scripts are test fixtures, not required player strategies; update them when intentionally changing a level.

Timing slack is **informational**, not a pass/fail difficulty target. Route sweeps vary one input at a time and record the contiguous successful range around its baseline; the isolated lightning test records its longest successful range. Slack is the time between the earliest and latest successful inputs, so a single successful frame has zero slack. Bounded sweeps can report lower bounds. These simulations do not replace human/device playtesting or establish subjective difficulty.

CI runs the gameplay tests without generating or uploading difficulty reports. Optional local JSON reports include revision/source hashes, route metadata, input locations, frames, milliseconds, and slack. Grass Adventure also reports duration and actual damage separately from healing. Missing records or `null` windows indicate incomplete measurement. Reports are not committed or published with the games.

To generate a local report:

```sh
export GAME_TEST_REVISION="$(git rev-parse HEAD)"
GAME_TEST_REPORT="$PWD/.test-results/pandas-hideout.json" node --test pandas-hideout/tests/game.test.cjs
```

Use the corresponding game/test path for another suite. Without `GAME_TEST_REPORT`, tests do not write files. Local revisions are `null` unless supplied through `GAME_TEST_REVISION`. Milliseconds describe simulation time, not device input latency.

## Publishing

Set **Settings → Pages → Source** to **GitHub Actions**. The [CI workflow](./.github/workflows/ci.yml) runs on pull requests targeting `main` in one job that tests all games and stages the static site into `_site/`. It has read-only repository permissions, no environment, no artifact uploads, and creates no deployment records. The [deployment workflow](./.github/workflows/deploy.yml) runs on pushes to `main` or manually from the Actions tab. Its single job also tests all games and stages the site, then uploads the required Pages artifact and deploys using the `github-pages` environment. In both workflows, the remaining independent suites still run if another fails, but site preparation and deployment require all tests to pass. Tests, package metadata, and nested workflows are not part of the published site. The menu uses relative links so it works under `/games/`.
