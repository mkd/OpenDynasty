# Backup and upgrade rehearsal

Run these checks before switching an existing server to a new release. Use the full source checkout and Node.js 24.15 or newer. Keep the previous source, image and matching private data together.

## What each distribution can recover

| Distribution | Identity and persistence | Named solo saves | Recovery unit |
| --- | --- | --- | --- |
| Node from source or local Mac preview | Local accounts or guests, automatic room saves on disk | Up to 40 per player | Private data directory with `campaigns.sqlite`. A local preview has its own data directory. |
| Docker or the prebuilt subpath package | Same Node host and accounts, automatic saves in the persistent world volume | Up to 40 per player | Matching release and world volume, or a verified SQLite snapshot in a clean volume |
| Managed Worker | Trusted sign-in gateway, automatic room saves in D1 | Unavailable | The managed database and original identity mapping |

A private title in **My games** identifies a live game on any host. Only self-hosted active solo games also keep a separate copy of the turn under **Load**. Restoring one creates a separate world with a new room code. Shared rooms resume from the latest committed order, including a player who already ended a turn while waiting for another player. A named save lives in the same database as the room. Losing that database loses both.

## Run the disposable drills

From the candidate checkout, run

```sh
node --test tests/recovery.test.mts tests/edge.test.mts
```

The [SQLite drill](../tests/recovery.test.mts) creates two accounts, a two-player Earth room and a hard Frontiers game on seed 17. It saves the solo position at turn 5, continues into turn 6 and closes the HTTP server with Earth still waiting for its second player. The test copies the stopped database directory and checks its SHA-256, SQLite integrity and foreign keys.

The drill uses a new private temporary directory, local ports on `127.0.0.1` and an empty static directory. It ignores `OD_DATA_DIR`, does not start the installer and deletes its fixtures on completion. It tests the game API. Verify browser assets and the reverse proxy separately using the [deployment checks](deployment.md).

By default both sides use the current code. To exercise a real upgrade, point the following command at a trusted, separate checkout of the previous release. It imports the previous server and game code and creates disposable data with them. Use a source checkout, never a backup directory.

```sh
OD_RESTORE_PREVIOUS=/path/to/previous-checkout node --test tests/recovery.test.mts
```

A passing run must prove all of the following.

1. The previous host resolves the pending turn on the original fixture, providing the expected result.
2. The candidate starts with a fresh copy. The drill clears the copy’s sessions, verifies both old identities are rejected, then signs each player back in. An obsolete map header receives HTTP 412 before any room read or save restoration.
3. Both seats match the saved views. The second player advances the shared game once. A duplicate order with the old revision fails. A named save belonging to someone else stays private.
4. Restoring the named save produces the original position. Playing one turn reproduces the previous server’s position. Only translation keys and parameters on new reports are exempt from the comparison. The source room and named save remain unchanged.
5. The candidate runs a newly created campaign under the current rules. Rollback uses the previous code with another fresh copy of the archived data. The extra campaign is absent, the old seat schema is intact and both turn comparisons pass again. The archived database digest remains identical.

For the 0.9 to 1.0 rehearsal, the upgrade line should show `720x360-hex-5 → 720x360-hex-6` and the rollback line should show `720x360-hex-5 → 720x360-hex-5`. Each should report `live 1 → 2` and `named 5 → 6`. A same-release test alone cannot establish compatibility across releases.

The [Worker tests](../tests/edge.test.mts) copy a complete managed world row into a separate SQLite fixture implementing D1’s statement interface. They check identity, continued play, automatic saves and the absence of local sign-in and checkpoint endpoints. They do not connect to a hosted D1 instance. Rehearse the provider's recovery procedure in an isolated managed environment before relying on it.

## Protect the real rollback point

Follow the [Node backup instructions](hosting.md#backups-and-upgrades) or [container restore guide](deployment.md) for private data. Stop writes before taking the final backup. Keep an off-server copy and verify that the expected rooms, members and checkpoint counts are present. A valid but empty database can pass SQLite integrity checks.

Invalidate restored sessions before letting users back in. Registered accounts can sign in again. Guests have no reusable password, so encourage registration while their original guest cookie still works. Restored data omits every order accepted after the snapshot. Record that cutoff and review the impact with players before replacing a live database.

The subpath installer takes a verified SQLite snapshot on upgrades. Its automatic service rollback restores the previous service and proxy configuration while retaining the current data. If a data rollback is needed, stop the writers and pair the earlier release with its matching snapshot in a clean directory or volume. Keep the failed candidate's data separately for investigation. Never point an older executable at a database containing newer campaign recipes.
