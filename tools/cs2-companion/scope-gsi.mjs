/** Only the authenticated local player's active weapon. No spectator data or ADS inference. */
const SNIPERS = new Set(["weapon_awp", "weapon_ssg08", "weapon_g3sg1", "weapon_scar20"]);
export function createScopeGsi(now = Date.now) {
  let seen = -Infinity, weapon = "";
  return {
    clear() { seen = -Infinity; weapon = ""; },
    ingest(payload) {
      seen = now(); weapon = "";
      const p = payload?.player, provider = payload?.provider;
      if (provider?.appid !== 730 || !provider.steamid || p?.steamid !== provider.steamid ||
          p.activity !== "playing" || !["T", "CT"].includes(p.team) || !(p.state?.health > 0) || !payload.map?.name) return;
      const active = Object.values(p.weapons || {}).filter(w => w?.state === "active");
      if (active.length === 1 && SNIPERS.has(active[0].name)) weapon = active[0].name;
    },
    state() { const fresh = now() - seen < 6000; return { fresh, active: fresh && !!weapon, weapon: fresh ? weapon : "" }; },
  };
}
