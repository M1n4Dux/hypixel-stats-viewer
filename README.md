# Personal Hypixel Stats Viewer

A lightweight, personal-use Node.js CLI utility for looking up Minecraft player statistics via the official Hypixel API v2.

## Purpose & Policy Compliance

- Built strictly for **personal/private use** to check player statistics (`Rank`, `Network Level`, `Bedwars`, `Duels`, `SkyWars`, `Online Status`, and `SkyBlock` profile summaries).
- Reads `HYPIXEL_API_KEY` from local environment variables — the API key is never committed to source control or exposed client-side.
- Uses a 12-hour local file cache to avoid redundant requests and stay well within Hypixel API rate limits.

## Usage

```bash
export HYPIXEL_API_KEY="your-personal-api-key"
node index.js Notch
```

## Endpoints Used

- Mojang API (`https://api.mojang.com/users/profiles/minecraft/<username>`) for UUID resolution
- Hypixel API v2 Player (`https://api.hypixel.net/v2/player`)
- Hypixel API v2 Status (`https://api.hypixel.net/v2/status`)
- Hypixel API v2 SkyBlock Profiles (`https://api.hypixel.net/v2/skyblock/profiles`)
