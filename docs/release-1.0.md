# OpenDynasty 1.0 Final

This release combines the 0.10 campaign work with the 1.0 accessibility, multiplayer and release work. It includes both generations of campaign rules. Start a **new world** to try all the additions. Existing rooms and named saves retain their original rules, starting sites and research requirements. Refresh open browser tabs after a server upgrade.

## Changes since RC 1

The governor and production panel now date a winning colony to the final harvest. A match ends before the calendar advances. Setup waits for both the player identity and the list of worlds before accepting a civilization choice. Existing worlds, preview storage and multiplayer orders retain their formats.

## Play the opening

Follow the [setup instructions](../README.md#run-a-server) to start the game. On a Mac with a prebuilt preview, double-click **Play-OpenDynasty.command**. From a Git checkout after building, use `bash deploy/subpath/Play-OpenDynasty.command`. The preview uses [port 5192](http://127.0.0.1:5192/) and a separate save directory. Press Control-C in Terminal to stop the server.

1. Choose **Solo → Living Frontiers**, select **Suomi** on seed 17 at Normal difficulty and begin.
2. Found Turku at the harbor. Close the city, delegate the worker and send the explorer to **Seek neighbors**. Keep the default civic and production settings for this replay.
3. End three turns. Open **World** on turn four and accept passage. After one more turn the treasury should show **106 gold** and the payment should show two gold for you and one for the other side. Reload and verify the receipt.
4. Open **Empire → Timeline**. The first entry preserves the terrain known at founding. Start the same seed again and try the inland opening. Compare your settlement and the toll you can negotiate.
5. For a different game choose **Earth** or **New World**. Use **World** to exchange goods or research. Discoveries let you maintain several agreements at once. The frontier scenario keeps its own single [River Fair contract](river-fair.md).

## 0.10 campaign changes

| Roadmap | What to try | How to check it |
| --- | --- | --- |
| 29–30 | Choose growth, learning or industry. Override the governor, queue up to three more orders and save a reusable plan. | In [city management](city-management.md), compare two cities with different completed buildings before applying a plan. |
| 31–32 | Press **I** or open **Empire**. Sort by completion, problem, population, priority, growth or production. Search unit roles, status, destination, place names or coordinates. | Pick a row to center it. Reopen the directory to recover the sort and filter. Select several cities to see which orders each can accept. Only visible rivals appear. |
| 33–35 | Inspect the working border, assigned improvements and worked deposits. Pin one deposit and compare growth and construction forecasts. | Check two overlapping districts. A worker reserves a job in transit. Manual orders release it. |
| 36–38 | Negotiate goods or academic exchanges. Both partners name a city. Try a depot, a festival or a unit upgrade. | Compare the treasury and earnings before and after each investment. See the [matched economy trials](economy-trials.md). |
| 39–41 | In **Society**, compare the two paths to orbital flight, name a permanent tradition, inspect a reform or make a city a seat of learning. | Compare early yields on the coast and inland. Reform previews show city-level changes. Starting the other research path remains possible. |
| 42–45 | Watch rivals explore, defend, expand, trade and pursue projects. Compare candidate replacements for a unit in a friendly city. | Check canceled orders, price, terrain and visible modifiers. [Tactical notes](tactics.md) explain the limits of each forecast. |
| 46–47 | Change the calendar preference. Follow the public project race in **World**. | Turn and era stay visible. A warning follows the third completed project. Opponents’ unfinished production remains private. In a simultaneous finish, the larger unspent science reserve wins. A tie favors the earlier seat. |
| 48–49 | Capture or develop a city and compare near, regional and strategic zoom. | Founding architecture survives a change of owner. Investments add visible districts. See [art and measured costs](art.md). |
| 50–52 | Try each of the three scores, move the camera between environments and pin a selected hex. | Compare the [sample banks](audio.md), volume controls, event previews and captions. The synthesized fallback remains available if samples cannot load. |

### Economics and research

On Earth and New World, each exchange lasts 16 harvests. Both parties pay one gold in upkeep per harvest. Market goods pay three net gold to each side. Scholars’ mail pays one net gold and two science. A depot costs 12 gold and gives its owner two additional gold per harvest. It needs six paid harvests to recover the investment. Either partner can end the agreement. Losing an endpoint or going to war stops both payments. The pair must wait three turns before renegotiating.

You start with one trade slot. The wheel and Global transport each add a slot. Alliance science rounds upward and the percentage stops growing at 25%. A joint exchange with an ally adds two science. The World panel shows the marginal effect of another ally. Even with spending, late gold reserves remained high in scripted play.

Orbital flight requires Modern physics plus either Global transport or Constitutional politics. The forecast assumes current science income. With a founding belief, a patron city costs 30 faith and earns three science and one faith each turn. Scholarly assemblies cost 60 faith, grant immediate science and have a five-turn cooldown. Reforms stand for eight turns.

## 1.0 changes

| Roadmap | Player or operator check |
| --- | --- |
| 53–55 | Host a private multiplayer room. Unlimited remains the default. Choose a five-minute, one-hour or 24-hour turn clock, review grace and pause controls, and check confirmation or retry after a slow order. Register an eligible guest before expiration to keep that guest’s worlds. |
| 56–57 | [Hosting](hosting.md) describes revision updates, fallback snapshots and independent world contexts. Server tests compare interleaved rooms with isolated reference runs. |
| 58–60 | Press **M** for keyboard navigation, **R** for research and **U** for units. Change language, text size, large targets, contrast, motion and caption persistence in [accessibility settings](accessibility.md). |
| 61 | **Empire → Timeline** stores up to 384 private milestones, preserving the first 64 as the record grows. The chronicle keeps the latest reports. Older games have no historical geography to reconstruct. |
| 62 | [Opening trials](opening-trials.md) compare expansion, diplomacy, defense and trade, rotated between seats. Six additional seeds checked the revised starting positions. |
| 63 | [Recovery](recovery.md) rehearses a 0.9 SQLite upgrade and rollback using disposable live rooms and named saves. The managed Worker uses automatic room saves and a different recovery path. |
| 64 | [Release checks](../.github/workflows/release.yml) cover the Node host, both browser engines, Worker, installer, container and prebuilt archive. Missing release artwork stops packaging. |
| 65 | Follow [the contributor guide](../CONTRIBUTING.md) to export editable market art and a playable cue, run the tests and include a reproducible seed with an issue. |

An expired multiplayer clock resolves at most one round on the next authenticated room request after grace. Orders without instructions wait. Previously assigned routes and automation continue. An unattended server does not run a background turn scheduler.

## Validation and known limitations

- In the [opening trials](opening-trials.md), the scripted player won 24 of 144 games from the first position and 126 of 144 from the second in the original validation comparison. After matching coastal districts more closely and removing a seat-dependent belief choice, the counts were 70 and 67. Each count covers a separate set of games against a rival. All 288 final validation games reached Mars. None included a war.
- In [30 deliberate disputes](conflict-trials.md), Hard rivals declared war in four of ten games. All 60 replays matched their original outcomes. The tests cover diplomacy and trade continuity. Battle balance needs further playtesting.
- Invite new players to try the opening without coaching. Compare voluntary replay, trade clarity and time to the first meaningful decision. The trials measure bot behavior. Only human testers can assess enjoyment.
- High-density rendering uses the existing illustrated sheets and new vector detail. A 1920 × 1080 layout check does not establish native resolution for every illustrated asset. Cold zoom transitions can still stall. Test a lower-memory phone and sustained audio on headphones before a public rollout.
- Spanish covers the main play loop and common reports. Some advanced explanations, account screens and help remain in English. Legacy reports keep their original text.
- The managed-host restore test uses a local D1-compatible SQLite adapter. The live provider backup, live server upgrade and production rollback are separate operations.
