# Hosting OpenDynasty

One Node process serves the browser client, resolves orders and runs the computer players. SQLite holds accounts, private rooms, and the complete state of every game. Closing the browser pauses your participation. A world advances when all active human players end their turns. Unlimited turns are the default. Timed worlds also need no background simulation.

## Run on your machine

Use Git and Node.js 24.15 or newer. From a clean checkout, run

```sh
npm ci
npm test
npm run build
npm start
```

Open [the server](http://127.0.0.1:8080/) using that exact hostname. The main game depends on its server, including when you compete against bots alone. For container deployment and HTTPS, see [Deploying one OpenDynasty server](deployment.md).

### Verify a shared game

1. Open two browser profiles or two different browsers. Two tabs in one profile share the same identity.
2. Start a guest session or sign in with a separate account in each profile. In the first browser, choose Egypt and either **Earth** or **New World**, then create a room. Send the link from **Copy invite link** or the eight-character code privately to the second player.
3. Join from the second profile as China. The host can start once the room has at least two participants including bots. Each room supports 16 seats. The host reserves the requested number of bot seats when creating the lobby. With two human players, choose at most 14 bots. For a solo world, you can choose up to 15.
4. Found a city. Check that the other player sees their own part of the map. End one player's turn, reload, and confirm the year has not changed. End the other player's turn and verify both browsers reach the next turn.
5. Stop and restart the server with the same data directory. Each player can resume from their room list. Members can return to their own games without an invite. New participants can join only while the host is assembling the lobby.

Each human may belong to 24 open or active rooms at once. Leaving a lobby transfers hosting to the next human. Explicitly leaving an active game relinquishes that civilization to a bot. When the last member explicitly leaves, the server deletes the room and its automatic save. Named saves remain available. Closing a tab preserves the seat. With unlimited turns, a disconnected player can hold up the game until they return.

### Time per turn

In Host, choose **Time per turn**. Unlimited waits for everyone to end the turn. Optional limits are 5 minutes, 1 hour or 24 hours. Every player sees the choice in the lobby. A clock requires two human participants. Five-minute turns have one minute of grace. Longer turns have five. Players can still act through grace. The host can pause or resume the countdown from the clock on the map. Players may continue voluntarily during a pause. The clock stops if only one active human remains.

The host stores UTC deadlines and paused time in the room. When grace ends, the next authenticated room visit, automatic poll or order resolves at most one round. Unissued orders wait, existing routes and automation continue, and players keep their seats. The chronicle explains why the turn advanced. A late order is rejected so it cannot affect the following turn. The next interval starts when the round resolves. An idle server never catches up multiple rounds at once. The clock survives restarts and host transfers on both adapters. It is separate from the simulation and from named solo saves.

### Accounts and guests

A guest cookie lasts 14 days. Register a new account during that guest session to retain your seats and continue on another browser. Guest access cannot be recovered after cookie loss, signing out, switching to an existing account or session expiry. For a long-running game, have everyone register before the first turn. Existing accounts sign back in after expiry. There is no email recovery service.

The server checks session membership, turn rules and the expected room revision on each order. It derives the player from the session and constructs a view for that seat. Other players' private campaigns and unseen units stay on the server. An accepted order, any bot moves and the resulting world snapshot commit in a single transaction. If the browser misses a reply, retry the same order with its original identifier. A matching receipt lets the server acknowledge the order without applying it twice. A stale revision without a matching receipt returns HTTP 409. Refresh the world before submitting a fresh order. Clients cannot replace a multiplayer world with an uploaded save.

### Named saves and upgrades

The SQLite host allows 40 named solo saves per player, including guests. Registering a guest preserves these snapshots. Only the owner can list, restore or delete them. The server checks the current room revision, copies the position directly from its database and restores into a new room with the same civilization. Restoring uses one of the 24 active room slots. The managed host supports automatic room saves only.

The host chooses the map when creating the lobby. For **New World**, `POST /api/rooms` includes a numeric `mapSeed` between 1 and 2,147,483,647 inclusive. **Earth** omits the field. The initial choice follows the room through joins, host changes, orders, restarts and named saves. Older worlds without a seed remain on Earth. Games with more than eight seats use the larger starting lineup, including when a bot takes over a departing player's seat. The seed is visible to room members. It grants no access to the room or other seats.

The host sets one difficulty for all bots in a world, including those that take over after a human leaves. The room creation request accepts `difficulty` as `easy`, `normal` or `hard`. Omitting the field selects Normal. Joining a room, issuing an order or restoring a named save preserves that choice. On first startup, the SQLite server adds a difficulty column with the Normal default. Earlier rooms and saved games use Normal on both servers.

Room and checkpoint requests include `X-OpenDynasty-Map: 720x360-hex-6`. HTTP 412 means the client needs a reload after a rules upgrade. Older tabs cannot issue orders or restore games using outdated rules. See [the migration notes](geography.md) for the conversion rules.

## Settings

| Environment variable | Purpose |
| --- | --- |
| `OD_PORT` | HTTP port, default 8080 |
| `OD_BIND` | Bind address, default `127.0.0.1`. Use `0.0.0.0` only inside a container or a restricted network behind a proxy. |
| `OD_DATA_DIR` | Persistent private directory, default `~/.local/share/opendynasty` |
| `OD_ORIGIN` | Exact public HTTPS origin without a trailing slash when behind a reverse proxy |
| `OD_SIGNUP` | Set to `0` to prevent new registration and guest upgrades. Existing accounts may still sign in. |
| `OD_GUEST` | Set to `0` to close new guest sessions. Current cookies continue until expiry. |

Keep the data directory outside the web root and source checkout. The database is `campaigns.sqlite`. Before inviting users, choose a permanent host and scheme. Local development cookies and public HTTPS cookies are separate.

### Source download

The server provides `/source.zip`. By default the first start after each build creates it from **every file tracked in the current Git commit**. Review the committed files before publishing. Build from the exact clean revision you intend to serve. Keep secrets, private data and backups outside Git. If you build from a source download without Git, place the matching complete source archive at `dist/source.zip` after building. Include build scripts, creative assets, notices and [licenses](../LICENSE.md).

## Small community server

Run one unprivileged process under a supervisor with a private writable data directory. Example settings for a host behind a reverse proxy at `play.example.org` are

```sh
export OD_ORIGIN=https://play.example.org
export OD_DATA_DIR=/var/lib/opendynasty
export OD_GUEST=0
npm start
```

Proxy the entire origin to `127.0.0.1:8080` over loopback. Terminate TLS at the proxy, preserve the original `Host`, `Origin` and cookie headers, bypass caches and rate-limit requests. Keep request bodies small. The application rejects JSON above 256 KiB. It accepts writes from the configured origin only. With `OD_ORIGIN` set, browsers receive a Secure, HttpOnly, SameSite=Strict session cookie. The database holds salted scrypt password hashes and digests of random session tokens.

The process allows up to 30 combined login, guest creation and registration attempts per minute, with up to three concurrent password checks. The room code is a shared invitation. Anyone with the code and access to your server can take a free human seat before the game starts. There is no public matchmaking, automatic timeout or moderation service. Close guest entry and registration after inviting your group. Review access controls, disk usage and abuse handling before opening to the public.

### Media delivery

Both builds publish `media.json` next to the game. Schema 1 records the game version and each image or audio file’s relative path, MIME type, byte count, SHA-256, load priority, creator, source, credits and license. Use the same build for the client and manifest. The starting map sheets load ahead of optional portraits. The browser receives version hashes in the client bundle, so opening the game requires no separate manifest request.

The servers expose single byte ranges and HEAD requests for media and the source ZIP. Only media URLs with a matching `?v=<sha256>` receive a year of immutable caching. Unversioned media must revalidate. Session and game data stay uncached. Keep `Range`, `If-Range` and the full query string intact through a proxy.

The MP3 bank is optional. Build without `public/audio` to use synthesis alone. Audio generation is separate from the server build. The checked-in files require no external download, Python libraries or encoder at runtime. See [audio credits and rebuilding](audio.md#sample-sources).

### Backups and upgrades

Run the [disposable recovery drills](recovery.md) to compare a clean restore and rollback across versions. The guide lists save and recovery features for each distribution.

1. Stop the process cleanly. Copy the complete private data directory to a protected backup. Treat the copy as sensitive, including active sessions. Record the deployed Git revision.
2. Before upgrading, prepare a separate checkout, install dependencies, run the tests and rebuild. Verify a restore with a copy of the data and the previous release before switching. Test the new release with that copy on another loopback port. Play a turn from an existing campaign and inspect its revision.
3. If rollback is necessary, stop the new process and restore both the previous release and its matching data directory. Set ownership to the server user with directory permissions `0700` and file permissions `0600`. Before restarting an old backup, invalidate restored sessions using `sqlite3 /path/to/campaigns.sqlite 'DELETE FROM sessions;'` to prevent revoked sessions becoming valid again. This also invalidates guest access. A restored database loses changes made after that backup.

The server creates the room and membership tables alongside the previous release's account and campaign tables. Legacy solo saves remain separate. Earth snapshots carry a format version. When the format changes, migrate a copy and test it before upgrading live games.

## Private hosted edition

The optional [Worker adapter](../server/edge.mjs) shares the game engine and browser client. It replaces the Node account server with a trusted identity gateway and a D1 database. Its two requirements are a database binding named `DB` with [the worlds schema](../drizzle/0000_worlds.sql) and an upstream service that strips user-supplied identity headers and sets `oai-authenticated-user-id` for signed-in requests. **Never expose this adapter directly to untrusted clients.** Use the Node server for independent hosting.

The hosted edition saves accounts and worlds separately from self-hosted copies. It derives a public alias from the signed-in identity. Invitations cannot grant access to the private server. Room membership, projected views, order rules and turn boundaries work the same way. Each write checks the saved revision in a single database update.

From the hosted game's source download, run `npm ci`, then `node deploy/worker.mjs` with the zip utility installed. This writes `dist-worker/server/index.js`. The online source archive contains the campaign, tests for the adapter and simulation, build files and unmodified backdrop. The separate historical gallery, native server and hosting account configuration are excluded.

The Worker stores each MP3 and campaign image once inside its source archive and decodes only the requested byte range. On a constrained host, run `OD_WORKER_AUDIO=0 node deploy/worker.mjs` to exclude the MP3 bank from both the runtime and its source ZIP. The generator and credits remain available. Check the output size against your host’s limits before upload.

## Hosting under an existing site's path

Use a separate loopback port and the existing HTTPS proxy. For example, set
`OD_HOST_PORT=18084`, `OD_ORIGIN=https://example.org` and
`OD_COOKIE_PATH=/opendynasty/` for the game service. Keep the port inside
the container at 8080. The origin is a scheme and hostname only. The cookie
path must begin and end in a slash. Its default is `/`.

Place the following routes inside the existing site, ahead of any catch-all
route or rewrite. Keep the original site handler for all other requests.

```caddyfile
redir /opendynasty /opendynasty/ 308
handle_path /opendynasty/* {
    reverse_proxy 127.0.0.1:18084
}
```

This strips the mounting prefix once. Preserve the host and origin headers
and the query string. A second Caddy instance would compete for ports 80 and
443. When Caddy itself runs in a container, use a shared private Docker
network and the game container's service address instead of host loopback.
All applications on the shared origin must be trusted, even with separate
cookie paths. The private hosted edition and self-hosted server do not share
accounts or saves.

### Confirming a delayed order

The map shows an order as sending, confirmed or awaiting a retry. If a reply is lost, reopen that world in the same tab and choose Retry. The browser keeps the original command, revision and random identifier in tab storage when available. It cannot queue another order for that world before the first is reconciled. A retry sends the same order, even after a refresh. It can apply an order that never reached the server if the world is still at the original revision.

Each private seat retains its eight most recent server receipts with the committed revision. Both hosts save a receipt atomically with the order. Repeating an identifier with changed content is rejected. An exact replay returns the current view and original acknowledgement. An older request outside this window still fails the revision check. If the tab was closed, review the world before placing a fresh order. Both hosts keep receipts outside player views and named saves.

### Guest session recovery

Self-hosted servers return the current guest’s expiration time from SQLite. My games, the game menu and named saves show the remaining access and local expiration date. Register a **new** account while the original guest session is valid. Existing seats and named saves follow that registration and work on another device. Signing in with a different account does not transfer a guest’s worlds. If registration is closed, no upgrade is offered.

A cleared or expired guest cookie cannot be replaced with a room code. The browser remembers an expiration timestamp to explain lost access on return. It is not a recovery credential. The managed host relies on its identity gateway instead of local accounts and guests.

### Revision-based room transfers

The web client requests a compact snapshot with `X-OpenDynasty-View: full`.
The server includes explored tiles once. Subsequent reads and orders send
the previous opaque view token. After checking identity and membership, both
hosts compare the current **seat projection** with the corresponding earlier
projection. The delta identifies its baseline revision, token and seat.
Exploration appends and rolling news and history updates retain common
records, including the first 64 entries of a full archive. When D1 reloads a dense
exploration bitset in tile order, the client sorts a copy of the previous
tiles and appends the new ones. Other permutations use full replacements. The client keeps its previous view intact.

A restart, a different Worker isolate, an evicted token or an incompatible
baseline returns a complete snapshot. If the client has lost the named
baseline, it reads the room again without replaying the order. The most
recent projections can occupy up to 64 entries or 8 MiB of serialized text
per process and expire after two minutes. These transient entries confer no
access rights. Private HTTP responses retain `no-store`. Clients omitting
the header receive the original complete response. Persistence still writes
a complete authoritative game per accepted order.

#### Local transfer measurement

Run `node tests/room-benchmark.mts` on Node 24. This creates a temporary
SQLite database on loopback for each seat count. Finland plays generated
seed 17 with one human, automated starting workers and scouts, and all
other seats controlled by bots. The benchmark checks each reconstructed
view against an independent full read. These results cover turns 81–120
of the integrated 1.0 candidate at `cbc5244` on 15 December 2026.

| Seats | Samples | Mean full JSON bytes | Mean delta JSON bytes | End turn p95 |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 40 | 52,719 | 2,465 | 5.3 ms |
| 8 | 40 | 54,623 | 3,145 | 19.8 ms |
| 16 | 40 | 57,240 | 4,738 | 50.0 ms |

All 120 responses used deltas. Bytes count uncompressed UTF-8 response
bodies, excluding HTTP headers. Time includes the loopback request,
simulation, commit and client reconstruction. The independent verification
read runs outside the timing interval. CPU load, network latency, proxy
compression, campaign rules and D1 latency can change these numbers.

### Geography and asynchronous work

Database operations and network requests can yield to other rooms. Carry
only the frozen descriptor returned by `worldContext(seed, seats)` across
an asynchronous boundary. It names both the atlas and its starting layout.
Run a simulation step with `inWorld(context, () => ...)` after awaiting
I/O. The engine's `withWorld` helper creates the same descriptor for a single
step. Returning a promise or passing an asynchronous function is an error.
No command holds a geography binding during a database read or write.
Migration also selects the saved geography before expanding old exploration.

The Worker adapter test interleaves Earth and three generated campaigns,
including different seat counts on the same seed. It compares all four
persisted games and reconnected projections with independently completed
runs. These tests exercise the asynchronous D1 interface on local SQLite.
