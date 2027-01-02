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
  versus: "VS",
});

export function killTime(seconds) {
  return "IN " + seconds.toFixed(2) + "s";
}
