# unbound-plugins

Plugins for [Unbound](https://unbound.rip) (Discord iOS and Android).

## Plugins

| Plugin | Description | Install URL |
| --- | --- | --- |
| [Server Info](#server-info) | A server's details, owner, and which of your friends are in it | `https://raw.githubusercontent.com/thebubster/unbound-plugins/dist/server-info/manifest.json` |

To install, open Unbound → Plugins → **+** → **Install from URL** and paste the plugin's URL. Plugins install turned off, so switch it on afterwards.

### Server Info

After Vencord's ServerInfo plugin. Long-press a server and pick **Server Info**:

- **Info:** the server's icon, name, owner and details (ID, creation date, member, role and channel counts, boosts, vanity URL, verification, explicit content and 2FA levels, features). Tap a detail to copy it.
- **Friends** and **Blocked:** which of your friends and blocked users are in the server, with their roles. Tap anyone, or the owner, to open their profile.

## Development

```sh
bun install
bun run dev    # watches and rebuilds the plugin you change
bun run build  # builds every addon once into its dist/ directory
```

The `dist` branch holds the built plugin that the install URL serves.

## Learn more

- Plugins: https://docs.unbound.rip/plugins/introduction
- Manifest reference: https://unbound.rip/docs/developer/publishing/manifest
