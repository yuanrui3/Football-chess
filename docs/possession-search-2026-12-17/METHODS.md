# Possession study methods and reproduction

All changes are local to this directory. The experiments use the existing web rules in [dist/engine.js](../../dist/engine.js). Runs used Node 24.22.3 on the local Windows CPU. The experiment needs neither an API key nor GPU training. The preview is optional.

## What changed

The December 14 tactical review traced several shotless games to the quality of positions reached before a kick. It also found that widening search and adjusting the passing shortlist had failed to improve play. The December 16 controller study made a narrower intervention. Here the unit of planning is a **sequence of legal actions**. A weak first pass can be part of a strong attack if it changes who can receive the ball, where they can carry it and which move budgets are left. The engine resolves one action at a time.

1. [Generate continuations](plays.mjs). Consider accurate landings of legal passes, including passes into space and a goalkeeper reset. Cut off lines whose cumulative pass accuracy falls below 0.8. Consider collections, carries and an immediate shot with a keeper reply. Some geometry is projected cheaply before checking the chosen continuation through the engine.
2. [Work backward from a close knight shot](runs.mjs). Start one rank inside the opponent's end of the pitch, on files e through j. Find direct deliveries and loose-ball collections from which a knight can stay or jump to the finish. Evaluate off-ball moves that bring a receiver into range. A quiet defensive turn can also prepare a counterattack. The knight is a deliberate domain-specific prior.
3. [Rank and challenge the plan](possession.mjs). Evaluate safety, the available lanes, shot quality and a fitted position value. When the best line is a promising setup, consider up to five distinct candidates. Predict up to two defender choices per candidate, then look for a reachable finish with the remaining legal moves. Penalize poor outcomes against the worse reply. The replies can coincide. Explicit pass-success projections, proxy tackle values and a representative defensive roll keep this an approximation. There is no complete chance tree or minimax guarantee.
4. **Replan on a mismatch.** Execute just the first action. Before using any continuation, compare phase, attacking side, turn, ball, remaining positioning moves, piece IDs and squares. A mismatched key discards the queue. Reconsider the attack after the opponent replies. The key omits some rule history, so this does not establish safety on every possible saved position.
5. **Keep a fallback.** The planner uses Tactical Fast with 350 nodes when it has no plan. The usual keeper reaction is shared. A decision sees the public board with the match random state replaced by a constant and its log and last action stripped. The independent selection draw breaks ties without reading chance outcomes.

The [example replay](replay.html) comes from `test-tactical-adww` in [the recorded fixtures](records.json.gz), actions 15–29. Ivory sends the ball back through its goalkeeper, brings the queen to e10 and the knight to e14, then waits for Black. After Black replies, the queen delivers to e14 and the knight carries to f16. The knight evades a tackle in this realization. The keeper then saves a 0.492 xG shot. The example illustrates a single route. Its frequency and the expected value of the full sequence are separate questions.

## What was learned

[Training](selfplay.mjs) generated 144 separate games, with 72 mirror games between earlier planners, 36 against Casual and 36 against a shallow search policy. The training planners used the Casual fallback. The [fit](fit.mjs) uses safe carrier positions immediately before the defender moves. Each training target is the signed sum of xG over the next 20 actions, discounted by 0.97 per action from the carrier's perspective. The 27 [features](features.mjs) describe lanes, mobility, pressure and game state. The model is ridge regression with penalty 20 and an unpenalized intercept.

The [fitted model](model.json) uses 1,873 examples from 116 games. In 455 examples from 28 held-out games, RMSE fell from 0.1869 for the training mean to 0.1830 for the fit. The planner clips the predicted value to [−0.05, 0.35] and uses a coefficient of 0.45 in the setup score. Some positions scored by the search differ from the training distribution. Predicting a future return under a training policy does not identify the causal value of an action.

The [development comparison](development.json) used common starts, with the same fallback as the opponent on these development games. Equal weight per opponent gave the following ranking. These figures are raw net xG per game, separate from the paired improvement on the test sets.

| Candidate | Fast, 24 games | Casual, 18 games | Mean of columns |
|---|---:|---:|---:|
| Earlier knight planner | +0.274 | +0.464 | +0.369 |
| Reply search without fitted value | +0.295 | +0.464 | +0.379 |
| Possession with fitted value | +0.399 | +0.437 | +0.418 |

The choice and the uniform Fast fallback were [recorded](final.json) before [freezing](freeze.json) the candidate for the primary test. Development covered the same *types* of starts as evaluation. The test seeds were held out. The search for knight routes was hand designed. It would be misleading to describe this as learning the tactic through reinforcement learning.

## Paired comparison

In each fixture, play one game as full Tactical and a second game as Possession against the same specified opponent. Full Tactical uses the installed 1,400-node search, depth cap eight, normal move variety, and handcrafted native evaluation. Both arms use the same engine, kickoff, formations, focal side, fouls and initial chance seed. Controller draws are indexed by fixture, action index and team. Divergent actions can use random draws for different events. Both games use a synthetic ten-minute clock that advances five seconds per action and resolve any pending keeper reaction at the 120-action limit. This convention differs from the live browser clock.

For each game, net xG is the sum of post-reaction goal probabilities for the focal player minus that for the opponent. A disguised shot contributes the average probability over the two possible targets after the keeper reply. The paired effect is Possession's net xG minus Tactical's net xG in the matched fixture. Penalties count in the primary metric. Removing their direct xG in a sensitivity analysis leaves all subsequent game events in place.

Each opponent has 36 fixtures, one per combination of the two sides, both kickoffs and all nine ordered pairs of starting formations. Each panel has three opponents. The experiments include ties, shotless games and every scheduled seed. The intervals are the 2.5th and 97.5th percentiles from 20,000 resamples of complete pairs within each opponent. The cost check also resamples whole fixtures, keeping the timing positions in a fixture together. Opponent-specific intervals are descriptive with no adjustment for multiple comparisons. The tested opponents and formations are fixed. These intervals cannot measure generalization to arbitrary policies or rule changes.

* [Primary protocol](design.json) and [baseline fixtures](reference-lock.json) cover standard Tactical, Tactical Fast and Casual. The baseline ran separately. The primary speed comparison uses a separate panel of 307 common public positions. For each game and each available decision class, a hash selects one position on the baseline path. Both controllers run on the same worker in hash-selected order. The planner starts with an empty queue. Native decisions must reproduce the reference result. The timer measures a decision excluding module load, controller construction and the shared keeper procedure.
* [Stress protocol](rep-design.json) and [additional fixtures](rep-lock.json) use a fresh seed set. [Opponents](rep-opponent.mjs) include full Tactical without move variety, a 350-node variant with wider early choices and a Possession variant that tries to deny delivery lanes. The last also has the new attack. It is a test of the complete opponent, so a win or loss cannot be attributed to lane denial alone. Both arms run on the same worker in randomized order. The speed comparison uses total charged decision time for the focal player. The stress test is an internal replication by the same implementation.
* [Exploratory component comparisons](ablation-lock.json) reuse the 72 primary Fast and Casual fixtures. Remove only the deliberate off-ball run generator, or set the fitted value coefficient to zero. The first intervention leaves other knight-specific logic and the native fallback in place. The [fallback control](fallback-lock.json) replaces every planner decision with the same 350-node native fallback. All three reuse the recorded full challenger as the other arm. They are explanatory checks chosen after the primary result. None selects a replacement bot.

The screen in the primary protocol requires a mean gain of at least +0.030, a positive lower interval limit, positive average effects against every opponent and a time ratio of at most 1.05. CPU time is secondary because thread CPU accounting is coarse on this host. A route projection and a native search expansion have different costs. Counts of those operations are for debugging. Heavy concurrent local play affects absolute times. Match simulations let each search finish, including decisions that would have exceeded the app's four-second watchdog.

[Independent trace reading](report.mjs) replays every primary and stress match through the installed rules, checks actions and state transitions, checks random state and board hashes, and recomputes xG using the underlying shot model for each target. It does not import the planner or the arena. The simulator also checks legality as it generates the games. These checks share the rules engine. They do not substitute for another researcher's independent implementation.

## Run locally

Use the repository root as the starting directory in PowerShell. All paths below are relative to this checkout. The launch script also looks for the local Codex Node runtime on Windows. No package installation is needed for simulation.

```powershell
Set-Location docs/possession-search-2026-12-17
node preview.mjs
```

Open the printed loopback address in a browser. Select **Possession · research** for either computer. Stop with Ctrl+C. The app is assembled in memory, has a separate browser origin and serves only the game assets and research modules. A worker error pauses the research game. The UI uses the actual clock and user settings. The tested configuration has fouls enabled. Avoid interpreting the planner's foul assumptions as calibrated for games with fouls disabled.

To call the frozen controller in a separate Node harness, use [policy.mjs](policy.mjs). Create one closure per team and per game. Supply the global action index and an independent unsigned 32-bit selection draw. The engine handles the match RNG separately.

```js
import {createPossession} from './policy.mjs';
const choose = createPossession();
const {action, stats} = choose(state, actionIndex, selectionDraw);
```

### Verify the recorded data

In the study directory, run the following checks with Node 24.22.3. When using a checkout containing only the compressed records, restore them first. The saved HTML replay and the playing preview also work without unpacking the data.

```powershell
node records.mjs restore
node report.mjs
node report.mjs --replicate
node diagnose.mjs
node diagnose.mjs --replicate
node components.mjs
node figure.mjs
node policy-check.mjs
node --experimental-vm-modules preview-check.mjs
node replay.mjs
```

To rebuild the portable ZIP, run `node portable.mjs` with the Windows tar utility or bsdtar available. The exporter verifies the 11 archive members against their sources and reruns the 66-decision smoke test. Optional browser checks use a locally installed Playwright package and Chrome in an isolated headless profile. Make Playwright available on the Node resolution path and run `node preview-browser.mjs` and `node replay-check.mjs`.

### Rerun from scratch

Use a clean copy of the checkout without the unpacked game directories. The pool resumes any existing per-fixture files. Keep the frozen parameter and seed files. Actual timing and record hashes that include timing will change. Use the paired values, actions and state hashes for deterministic comparisons. The following reproduces the selected training, development and evaluation pipeline. Worker numbers are adjustable for the machine.

```powershell
node reference.mjs 10
node selfplay.mjs 4
node fit.mjs
foreach ($policy in 'beta','geometry','possession') {
  node dev.mjs $policy fast 24 4 fast train
  node dev.mjs $policy casual 18 4 casual train
}
node development.mjs
node challenge.mjs test 10
node cost.mjs 2
node challenge.mjs replicate 10
node ablate.mjs 4
node fallback.mjs 4
node report.mjs
node report.mjs --replicate
node diagnose.mjs
node diagnose.mjs --replicate
node components.mjs
node figure.mjs
node replay.mjs
```

The optional alpha screen ran the first 18 development starts for each of Casual and Fast using a Fast fallback. To reproduce it, run `node dev.mjs alpha casual 18 4 fast train` and `node dev.mjs alpha fast 18 4 fast train`. This screen does not enter the development ranking. Existing research helpers used by the harness are [the previous controller study](../controller-study-2026-12-16/common.mjs), [engine binding](../queen-counter-2026-12-16/core.mjs) and [action checker](../tactical-700-disagreements-2026-11-19/support/game.mjs). The engine binding checks the SHA-256 digest of the installed engine with LF line endings. Use the matching version of the game for a repeat run.
