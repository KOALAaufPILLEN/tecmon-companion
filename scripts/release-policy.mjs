// First release with bundled installer artwork and repository-based missing-file downloads.
export function requiresBundledArtwork(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  return major > 0 || minor > 69 || (minor === 69 && patch >= 1);
}
