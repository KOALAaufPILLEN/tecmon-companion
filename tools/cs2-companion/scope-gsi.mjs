/** Only the authenticated local player's active weapon. No spectator data or ADS inference. */
const SNIPERS = new Set(["weapon_awp", "weapon_ssg08", "weapon_g3sg1", "weapon_scar20"]);
export function createScopeGsi(now = Date.now) {
  let seen = -Infinity, weapon = "", gun = "";
  return {
    clear() { seen = -Infinity; weapon = ""; gun = ""; },
    ingest(payload) {
      seen = now(); weapon = ""; gun = "";
      const p = payload?.player, provider = payload?.provider;
      if (provider?.appid !== 730 || !provider.steamid || p?.steamid !== provider.steamid ||
          p.activity !== "playing" || !["T", "CT"].includes(p.team) || !(p.state?.health > 0) || !payload.map?.name) return;
      const active = Object.values(p.weapons || {}).filter(w => w?.state === "active");
      if (active.length !== 1 || typeof active[0].name !== "string") return;
      // Aktive eigene Waffe für das Spraymuster des bewegten Fadenkreuzes (nur der Name, z. B. weapon_ak47).
      if (/^weapon_[a-z0-9_]{1,40}$/.test(active[0].name)) gun = active[0].name;
      if (SNIPERS.has(active[0].name)) weapon = active[0].name;
    },
    state() { const fresh = now() - seen < 6000; return { fresh, active: fresh && !!weapon, weapon: fresh ? weapon : "", gun: fresh ? gun : "" }; },
  };
}
