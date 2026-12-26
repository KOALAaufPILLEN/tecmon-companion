import {pathToFileURL} from 'node:url';
import {BRANDING_URL, MOTION_URL, verifyBrandingPack, verifyMotionPack} from '../tools/cs2-companion/branding-assets.mjs';
import {FIGURE_MODEL_URL, FIGURE_MODEL, verifyFigureModel} from '../tools/cs2-companion/figure-model.mjs';
import {requiresBundledArtwork} from './release-policy.mjs';

const REPOSITORY = 'KOALAaufPILLEN/tecmon-companion';
const API = `https://api.github.com/repos/${REPOSITORY}`;
const KEEP = 3;
function assertLatestReady(latest) {
  if (latest.draft || latest.prerelease || !requiresBundledArtwork(latest.tag_name)) throw Error('Publish stable v0.69.1 or newer with repository asset downloads before pruning');
  for (const name of [`TecMon-Companion-Setup-${latest.tag_name.slice(1)}.exe`, `TecMon-Companion-Update-${latest.tag_name.slice(1)}.exe`, 'TecMon-Companion-Update.json']) {
    if (!latest.assets?.some(asset => asset.name === name && asset.state === 'uploaded' && asset.size > 0)) throw Error(`Latest release is incomplete: ${name}`);
  }
}

export function planRetention(releases, latestId) {
  const ids = new Set();
  const published = releases.filter(release => {
    if (!Number.isSafeInteger(release.id) || ids.has(release.id)) throw Error('Invalid or duplicate release ID');
    ids.add(release.id);
    if (release.draft) return false;
    // Historical first release has the known typo v.0.3.1 and must also be retired.
    const knownTag = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(release.tag_name) || release.tag_name === 'v.0.3.1';
    if (!knownTag || !Number.isFinite(Date.parse(release.published_at))) {
      throw Error('Unrecognised published release; refusing automatic deletion');
    }
    return true;
  }).sort((a,b) => Date.parse(b.published_at) - Date.parse(a.published_at) || b.id - a.id);
  const keep = published.slice(0, KEEP), remove = published.slice(KEEP);
  if (!keep.some(release => release.id === latestId)) throw Error('Latest release is not among the newest three; refusing deletion');
  return {keep, remove};
}

// raw.githubusercontent.com antwortet der CI zeitweise mit 429/5xx. Nur solche Antworten begrenzt wiederholen;
// Größe und Prüfsumme bleiben Pflicht, jeder andere Fehler bricht sofort ab.
const RETRY_WAITS = [5000, 15000, 45000];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function verifyRepositoryAssets(request = fetch, wait = sleep) {
  for (const [url, limit, verify] of [
    [BRANDING_URL, 1024 * 1024, verifyBrandingPack],
    [MOTION_URL, 32 * 1024 * 1024, verifyMotionPack],
    [FIGURE_MODEL_URL, FIGURE_MODEL.size, verifyFigureModel],
  ]) {
    if (!/^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[a-f0-9]{40}\//.test(url)) throw Error('Asset source must be a fixed repository commit');
    let response = await request(url, {signal: AbortSignal.timeout(180000)});
    for (const ms of RETRY_WAITS) {
      if (response.status !== 429 && !(response.status >= 500)) break;
      await response.body?.cancel?.();
      await wait(ms);
      response = await request(url, {signal: AbortSignal.timeout(180000)});
    }
    if (!response.ok || !response.body) throw Error(`Repository asset unavailable: ${response.status}`);
    const chunks = []; let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > limit) throw Error('Repository asset too large');
      chunks.push(Buffer.from(chunk));
    }
    verify(Buffer.concat(chunks));
  }
}

export async function pruneReleases({request = fetch, token, apply = false, verifyAssets = verifyRepositoryAssets, log = console.log} = {}) {
  if (apply && !token) throw Error('A GitHub token is required to delete releases');
  async function api(endpoint, method = 'GET') {
    const response = await request(`${API}${endpoint}`, {
      method,
      headers: {Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(token ? {Authorization: `Bearer ${token}`} : {})},
      signal: AbortSignal.timeout(30000),
      redirect: 'error',
    });
    if (!response.ok) throw Error(`GitHub ${method} ${endpoint}: HTTP ${response.status}`);
    return method === 'DELETE' ? null : response.json();
  }
  const releases = [];
  for (let page = 1; ; page++) {
    if (page > 100) throw Error('Release pagination limit exceeded');
    const items = await api(`/releases?per_page=100&page=${page}`);
    if (!Array.isArray(items)) throw Error('Invalid release list');
    releases.push(...items);
    if (items.length < 100) break;
  }
  const latest = await api('/releases/latest');
  const plan = planRetention(releases, latest.id);
  log(`Keep: ${plan.keep.map(release => release.tag_name).join(', ')}`);
  log(`${apply ? 'Delete' : 'Dry run — would delete'}: ${plan.remove.map(release => release.tag_name).join(', ') || 'none'}`);
  if (!plan.remove.length) return plan;
  assertLatestReady(latest);
  // Verify the replacement sources before the first destructive request, even in a dry run.
  await verifyAssets(request);
  if (!apply) return plan;
  for (const release of plan.remove) {
    const check = await api(`/releases/${release.id}`);
    if (check.id !== release.id || check.tag_name !== release.tag_name || check.draft) throw Error('Release changed during cleanup');
    const current = await api('/releases/latest');
    if (current.id !== latest.id || current.tag_name !== latest.tag_name) throw Error('Latest release changed during cleanup; retry with a fresh plan');
    assertLatestReady(current);
    await api(`/releases/${release.id}`, 'DELETE');
    log(`Deleted release and its assets: ${release.tag_name}. Git tag retained.`);
  }
  return plan;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const flags = process.argv.slice(2);
  if (flags.some(flag => flag !== '--apply')) throw Error('Usage: node scripts/prune-releases.mjs [--apply]');
  if (process.env.GITHUB_REPOSITORY && process.env.GITHUB_REPOSITORY !== REPOSITORY) throw Error('Unexpected repository');
  await pruneReleases({token: process.env.GH_TOKEN, apply: flags.includes('--apply')});
}
