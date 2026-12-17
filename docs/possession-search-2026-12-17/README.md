# Possession, a research challenger to Tactical

**17 December 2026 · Football Chess · Web engine · Research only**

Possession gained **+0.315 net expected goals (xG) per game** over full Tactical on the primary test of 108 matched pairs. The 95% interval was **+0.206 to +0.423**. Against full Tactical itself the challenger won 11, drew 24 and lost 1, scoring 17 goals and conceding 5. It gained **+0.221** [+0.086, +0.355] in a second panel of 108 pairs with fresh seeds and different opponents. Production is unchanged.

[Play locally on Windows](Play%20Possession.cmd) · [Step through a recorded attack](replay.html) · [Portable bot and rules](Possession-bot.zip) · [Methods and reproduction](METHODS.md)

This research branch uses the [engine at 45fc3f4](https://github.com/yuanrui3/Football-chess/commit/45fc3f4a43f2775c1eaf6e27737ef4aba76a7403). The public game on the main branch has a different engine. With Node 24 installed, these commands create a separate checkout and start the local preview.

```powershell
git clone --single-branch --branch codex/possession-search-2026-12-17 https://github.com/yuanrui3/Football-chess.git Football-chess-possession
Set-Location Football-chess-possession/docs/possession-search-2026-12-17
node preview.mjs
```

The launcher starts a loopback server and opens the normal game with **Possession · research** available in the difficulty menu. The default computer is Possession. In watch mode the default matchup is Tactical against Possession. Run `node preview.mjs` from this directory for a manual launch. Stop with Ctrl+C. The portable ZIP contains the frozen controller and a separate Tactical reference with no primary or stress-test fixtures.

## Strength under matched conditions

Each pair asks what changes if we replace full Tactical with Possession against the same opponent. The two games use the same formations, color, kickoff, initial chance seed and decision-draw schedule. The primary score is the difference in xG for minus xG against after the keeper's reaction. A positive paired gain can occur even when a player still struggles against the opponent in absolute terms. Each opponent has 36 pairs. Both tests include all scheduled games.

| Primary opponent | Tactical net xG | Possession net xG | Paired gain [95% interval] | Possession W–D–L |
|---|---:|---:|---:|---:|
| Tactical | +0.018 | +0.308 | +0.291 [+0.123, +0.468] | 11–24–1 |
| Tactical Fast | +0.050 | +0.343 | +0.294 [+0.132, +0.459] | 13–22–1 |
| Casual | +0.252 | +0.612 | +0.359 [+0.146, +0.574] | 18–17–1 |
| **All 108** | **+0.107** | **+0.421** | **+0.315 [+0.206, +0.423]** | **42–63–3** |

Tactical's overall record in the reference games was 21–80–7. The paired improvement in actual goal differential was +0.287 per game [+0.120, +0.444]. Possession improved net xG in 64 pairs, declined in 40 and tied in four. Its overall gain remained +0.226 [+0.128, +0.329] after removing direct penalty xG. These are short games with a 120-action limit and any pending keeper response resolved.

## Fresh seeds and a defense aimed at the new attack

Possession passed the same four criteria in a second panel with three different opponents. The same code, model and 350-node fallback were used throughout. This was an internal replication. No outside team has validated the controller yet.

| Stress opponent | Tactical net xG | Possession net xG | Paired gain [95% interval] | Possession W–D–L |
|---|---:|---:|---:|---:|
| Tactical without move variety | −0.025 | +0.261 | +0.286 [+0.112, +0.462] | 13–20–3 |
| Wider 350-node search | +0.096 | +0.402 | +0.306 [+0.103, +0.509] | 19–14–3 |
| Possession with lane denial | −0.202 | −0.130 | +0.072 [−0.244, +0.370] | 9–16–11 |
| **All 108** | **−0.044** | **+0.177** | **+0.221 [+0.086, +0.355]** | **41–50–17** |

![Matched changes in net xG with paired intervals](strength.svg)

The stress-panel improvement in actual goal differential was +0.269 per game [+0.083, +0.454]. The paired xG gain with penalty contributions removed was +0.132 [+0.004, +0.259]. Total charged decision time was 10.0% of Tactical's [9.2%, 10.7%] with the two games of each pair run on the same worker and order randomized. The trace check covered 25,931 more actions and 335 shots.

**A countermeasure matters.** The sixth opponent used Possession's attack and tried to obstruct deliveries when there was no immediate tackle. It chose a lane-denial move 240 times against Possession. The challenger lost that matchup 13–17 on goals and its paired interval against that opponent includes zero. The comparison cannot separate the effects of facing the stronger attack and the extra defensive action. This is the clearest limit of the current policy.

[Stress results](rep-results.json) · [Paired observations](rep-pairs.json) · [Diagnostics](rep-diagnostics.json) · [Opponent code](rep-opponent.mjs)

## What the bot does differently

Possession plans how to **get a receiver into scoring range before the ball arrives**. The search works backward from dangerous knight shooting squares. It can combine a pass into space, a collection, a carry and an off-ball run. It considers plausible defensive replies, compares the setup with an immediate shot, and continues only while the visible board matches the plan. A small fitted value function helps order setups. Native Tactical Fast handles positions where the planner has no line.

[![A knight moves to e14 as the queen holds the ball on e10](replay.png)](replay.html)

In the primary test, Tactical took 118 shots worth 18.96 xG. Possession took 87 worth 56.02 xG, including 60 non-penalty knight shots worth 45.48 xG. Tactical created only one such shot. Possession drew 12 penalties. Its defensive performance was weaker, conceding 10.55 xG against Tactical's 7.45 across the 108 games. The net gain came from better chances in attack.

The mean primary gain was +0.378 when kicking off and +0.251 when defending first. It was +0.424 with the aggressive formation, +0.404 with neutral and +0.116 with defensive. The defensive-versus-defensive subset averaged −0.022 in just 12 pairs. Treat these slices as diagnostics.

## Which change mattered?

I replayed the 72 primary fixtures against Tactical Fast and Casual with one change at a time. Full Possession averaged +0.477 net xG on this subset. These comparisons reuse primary fixtures and were chosen after the main result. They measure the consequence of removing each component given the rest of the system. Their effects need not add up.

| Comparison policy | Net xG per game | Full Possession minus comparison [95% interval] |
|---|---:|---:|
| Deliberate off-ball runs disabled | +0.041 | **+0.436 [+0.306, +0.568]** |
| Fitted position value disabled | +0.445 | +0.033 [−0.073, +0.140] |
| Native 350-node fallback alone | +0.105 | +0.373 [+0.238, +0.508] |

The deliberate run generator covers attacks and preparations for a counterattack while defending. Removing it left the other knight-specific logic intact but eliminated all 40 non-penalty knight shots in this sample. The 350-node fallback alone also failed to create any. Without the fitted value the planner still generated 38. This favors coordinated planning as the explanation for the gain. The incremental effect of the value fit is unresolved. The analysis cannot isolate the separate value of each defensive forecast or the benefit of a knight motif in other rulesets.

[Component results and per-fixture scores](components.json) · [Off-ball and evaluator interventions](ablate.mjs) · [Fallback comparison](fallback.mjs)

## Cost and verification

On 307 shared public positions, Possession used **9.3%** of full Tactical's elapsed decision time [7.7%, 10.8%] and 9.2% of its measured thread CPU time. This check interleaved the two decisions and started Possession with no cached route. In the primary games its total charged decision time was 10.3% of Tactical's. There were zero Possession decisions and 18 full Tactical decisions longer than four seconds on the loaded test machine. The simulations allowed all searches to finish. These timings exclude worker startup, rendering and the shared keeper procedure.

The frozen challenger passed the [primary screen](design.json) for effect size, uncertainty, direction across opponents and cost. A separate trace reader checked 25,926 actions and recomputed 333 shot probabilities in this panel. The browser adapter reproduced 66 recorded actions and 12 native difficulty checks. A headless watch game completed ten actions without a worker error. The Node entry point reproduced all 379 focal decisions from six additional recorded matches with hidden state replaced.

[Primary results](results.json) · [Paired observations](pairs.json) · [Timing and mechanism checks](diagnostics.json) · [Development](development.json) · [Frozen files and fixtures](freeze.json)

## Decision

Keep the challenger separate from production. The clearest opportunity for a second version is to recognize a blocked knight route early, threaten a second receiver, and cover the counterattack if the pass fails. A useful independent test would use new opponents and longer games, vary the availability of the knight route, and measure latency and fallback behavior on the target devices. The marginal value of the small learned evaluator remains too uncertain to motivate a large GPU training job on its own.

The local [compressed records](records.json.gz) preserve all 882 fixture files from development, training, timing, validation and component tests. The [archive index](records-index.json) contains counts and hashes. All estimates are specific to the installed web engine and the chosen opponent pool.
