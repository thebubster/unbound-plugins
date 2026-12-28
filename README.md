# unbound-plugins

Plugins for [Unbound](https://github.com/unbound-app) (Discord iOS).

## Plugins

### ServerInfo
Port of Vencord's ServerInfo plugin. Run `/serverinfo` (optionally with a server `id`) to see the server's name, ID, creation date, owner, member/role/channel counts, description, vanity URL, verification/NSFW/2FA levels, boosts and features. Includes a "Copy ID" button.

## Building

```sh
npm install --legacy-peer-deps
npm run build   # outputs to dist/<plugin>/
```
