# unbound-plugins

Plugins for [Unbound](https://github.com/unbound-app) (Discord iOS).

## Plugins

| Plugin | Description | Install URL |
| --- | --- | --- |
| [ServerInfo](#serverinfo) | View info about a server via `/serverinfo` | `https://raw.githubusercontent.com/thebubster/unbound-plugins/dist/server-info/manifest.json` |

To install, open Unbound → Plugins → Install and paste the plugin's URL.

### ServerInfo
Port of Vencord's ServerInfo plugin. Run `/serverinfo` (optionally with a server `id`) to see the server's name, ID, creation date, owner, member/role/channel counts, description, vanity URL, verification/NSFW/2FA levels, boosts and features. Includes a "Copy ID" button.

## Building

```sh
npm install --legacy-peer-deps
npm run build   # outputs to dist/<plugin>/
```
