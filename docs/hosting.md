# Hosting OpenDynasty

The browser runs the game and its rival. Guest play needs only the static build. Add the Node server for optional accounts and one private backup per player. There’s no background simulation, hosted dependency or subscription. The server validates replays for solo play. It doesn’t adjudicate competitive games.

## Run a private server

Start with a clean checkout, Git and Node.js 24.15 or newer. From the project root, run

```sh
npm ci
npm test
npm run build
node server/index.mjs
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080) using that exact hostname. The development server and the standalone HTML support local saves only. To test cross-device play, register in the backup panel, play a few turns and choose **Back up game**. Sign in from a second browser and choose **Restore backup**. Signing out leaves local saves in the browser.

The server stores accounts, sessions and campaigns in `~/.local/share/opendynasty/campaigns.sqlite`. It uses Node’s SQLite and crypto modules. The app binds to loopback only.

| Environment variable | Purpose |
| --- | --- |
| `OD_PORT` | Loopback port, default 8080 |
| `OD_DATA_DIR` | Private persistent directory outside the web root and source checkout |
| `OD_ORIGIN` | Exact public HTTPS origin with no trailing slash when behind a reverse proxy |
| `OD_SIGNUP` | Set to `0` to close registration. The default allows new accounts |

### Source download

The backup panel links to `/source.zip`. By default, the first server start after building creates it from **every file tracked in the current Git commit**. Review the committed files before publishing. Keep the checkout clean, including local modifications you want to share in the deployed revision. Never commit secrets, private data or backups. If you build from a source download without Git, place the matching complete source archive at `dist/source.zip` after building. Include the build scripts, creative assets, notices and [licenses](../LICENSE.md).

For static hosting, copy the contents of `dist/` to a web root. Include the matching source download and provide a visible link to it if you modify the project. Verify that the link works after every upgrade.

## Small community server

Run a single unprivileged process under a supervisor with a private writable data directory. Build from the release checkout before starting. For example, on a host with a reverse proxy at `play.example.org`, set

```sh
export OD_ORIGIN=https://play.example.org
export OD_DATA_DIR=/var/lib/opendynasty
node server/index.mjs
```

Proxy the whole origin to `127.0.0.1:8080` over loopback. Terminate TLS at the proxy, preserve the original `Host`, `Origin` and cookie headers, bypass caches and rate-limit requests. Keep request bodies small. The application rejects JSON above 256 KiB. It accepts account writes from the configured origin only. With `OD_ORIGIN` set, browsers receive a Secure, HttpOnly, SameSite=Strict session cookie. Sessions expire after 14 days. The database holds salted scrypt password hashes and digests of random session tokens.

This setup targets small groups. It permits up to 30 sign-in or registration attempts per minute across the process and up to three concurrent password checks. There’s no email recovery, moderation interface or multi-host coordination. Close registration after inviting your group. Review access controls and abuse handling before opening to the public.

### Backups and upgrades

1. Stop the process cleanly. Copy the complete private data directory to a protected backup. Treat the copy as sensitive, including active sessions. Record the deployed Git revision.
2. Before upgrading, prepare a separate checkout, install dependencies, run the tests and rebuild. Verify a restore with a copy of the data and the previous release before switching. Test the new release with that copy on another loopback port. Play a turn from an existing campaign and inspect its revision.
3. If rollback is necessary, stop the new process and restore both the previous release and its matching data directory. Set ownership to the server user with directory permissions `0700` and file permissions `0600`. Before restart, invalidate restored sessions using `sqlite3 /path/to/campaigns.sqlite 'DELETE FROM sessions;'` to prevent revoked sessions becoming valid again. A restored database loses changes made after that backup.

The backup slot stores the rules version, scenario, seed and accepted command sequence. Each upload replays its commands and checks the account and revision. If another tab or device has overwritten the slot, the upload fails with HTTP 409. Refresh the backup panel and decide which copy to keep. Importing an old save requires support for its rules version in the new release.
