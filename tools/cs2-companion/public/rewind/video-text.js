// Text burned into exported videos is independent of the Companion UI locale.
// Player names and custom titles are supplied by the recording job.
export const videoText = Object.freeze({
  highlights: "HIGHLIGHTS",
  searching: "SEARCHING",
  locked: "TARGET LOCKED",
  matchOutro: "YOUR MATCH. YOUR MOMENTS.",
  clipOutro: "YOUR GAME. YOUR MOMENTS.",
  teamHighlights: "TEAM HIGHLIGHTS",
  nextPlayer: "NEXT PLAYER",
  player: "Player",
  scene: "SCENE",
  enemy: "ENEMY",
  control: "CTRL",
  mouse: "MOUSE",
  aimTrail: "AIM TRAIL",
  demoInputs: "DEMO INPUTS",
  noKeys: "NO KEY DATA",
  kills: "KILLS",
  headshots: "HEADSHOTS",
  longest: "LONGEST",
});

export function killTime(seconds) {
  return "IN " + seconds.toFixed(2) + "s";
}

/** Tag of one kill: its number in the round, the headshot only for a single kill. */
const killTags = ["", "", "#DOUBLEKILL", "#TRIPLEKILL", "#QUADKILL", "#ACE"];

/**
 * Tags at the top right: game, map and the best moment reached so far in this scene. Fixed words only; the map label is
 * reduced to letters and digits ("DUST II" becomes "#DUST2"). A moment never shows before its kill has happened.
 */
export function videoTags(map, kills = [], t = Infinity) {
  const place = String(map ?? "").toUpperCase().replace(/\bII\b/, "2").replace(/[^A-Z0-9]/g, "").slice(0, 14);
  const last = kills.findLast(([at]) => at <= t);
  const moment = last ? killTags[Math.min(last[1], 5)] || (last[2] ? "#HEADSHOT" : "") : "";
  return { fixed: ["#CS2", ...(place ? ["#" + place] : [])], moment, at: moment ? last[0] : null };
}

/** The year comes from the job, so a finished video never changes. */
export function copyright(year) {
  return "\u00a9 " + (Number.isInteger(year) ? year + " " : "") + "www.TecMon.Online";
}
