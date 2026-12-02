'use strict';

const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join(__dirname, '.stats-cache.json');
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function readCache() {
  try {
    if (!fs.existsSync(CACHE_FILE)) return {};
    return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeCache(cache) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
  } catch {
    // Non-fatal cache write error
  }
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data };
}

function calcNetworkLevel(exp = 0) {
  if (!exp) return 0;
  return Math.round(((Math.sqrt(2 * exp + 30625) / 50) - 2.5) * 100) / 100;
}

function resolveRank(player) {
  if (!player) return 'None';
  if (player.rank && player.rank !== 'NORMAL') return player.rank;
  if (player.monthlyPackageRank && player.monthlyPackageRank !== 'NONE') return 'MVP++';
  if (player.newPackageRank) return player.newPackageRank.replace('_PLUS', '+');
  return 'None';
}

async function lookupStats(username) {
  const apiKey = String(process.env.HYPIXEL_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Missing HYPIXEL_API_KEY environment variable.');
  }

  const cache = readCache();
  const key = username.toLowerCase();
  const cached = cache[key];
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return { ...cached.payload, fromCache: true };
  }

  const mojang = await fetchJson(
    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`
  );
  if (!mojang.ok || !mojang.data?.id) {
    throw new Error(`Could not resolve Mojang UUID for "${username}".`);
  }

  const uuid = mojang.data.id;
  const headers = { 'API-Key': apiKey };

  const [playerRes, statusRes, sbRes] = await Promise.all([
    fetchJson(`https://api.hypixel.net/v2/player?uuid=${encodeURIComponent(uuid)}`, headers),
    fetchJson(`https://api.hypixel.net/v2/status?uuid=${encodeURIComponent(uuid)}`, headers),
    fetchJson(`https://api.hypixel.net/v2/skyblock/profiles?uuid=${encodeURIComponent(uuid)}`, headers),
  ]);

  if (!playerRes.ok || !playerRes.data?.success) {
    throw new Error(playerRes.data?.cause || `Hypixel API error (${playerRes.status})`);
  }

  const player = playerRes.data.player || null;
  const bw = player?.stats?.Bedwars || {};
  const duels = player?.stats?.Duels || {};
  const sw = player?.stats?.SkyWars || {};
  const profiles = Array.isArray(sbRes.data?.profiles) ? sbRes.data.profiles : [];
  const activeProfile = profiles.find((p) => p.selected) || profiles[0] || null;

  const summary = {
    username: player?.displayname || mojang.data.name,
    uuid,
    rank: resolveRank(player),
    networkLevel: calcNetworkLevel(player?.networkExp || 0),
    online: statusRes.data?.session?.online === true,
    game: statusRes.data?.session?.gameType || null,
    bedwars: { wins: bw.wins_bedwars || 0, finalKills: bw.final_kills_bedwars || 0 },
    duels: { wins: duels.wins || 0, kills: duels.kills || 0 },
    skywars: { wins: sw.wins || 0, kills: sw.kills || 0 },
    skyblockProfile: activeProfile ? `${activeProfile.cute_name} (${activeProfile.game_mode || 'Normal'})` : 'None',
  };

  cache[key] = { cachedAt: Date.now(), payload: summary };
  writeCache(cache);
  return { ...summary, fromCache: false };
}

if (require.main === module) {
  const username = process.argv[2];
  if (!username || username === '--help' || username === '-h') {
    console.log('Usage: HYPIXEL_API_KEY=<key> node index.js <minecraft-username>');
    process.exit(username ? 0 : 1);
  }

  lookupStats(username)
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((err) => {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    });
}

module.exports = { lookupStats, calcNetworkLevel, resolveRank };
