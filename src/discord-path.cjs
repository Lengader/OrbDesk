const fs = require('node:fs/promises');
const path = require('node:path');
const discordName = /^Discord(?:PTB|Canary)?\.exe$/i;
async function validExecutable(candidate) {
  if (typeof candidate !== 'string' || !path.isAbsolute(candidate) || !discordName.test(path.basename(candidate))) return false;
  try { return (await fs.stat(candidate)).isFile(); } catch { return false; }
}
async function findInDirectory(directory, filename) {
  const direct = path.join(directory, filename);
  if (await validExecutable(direct)) return direct;
  try {
    const versions = (await fs.readdir(directory)).filter(name => /^app-\d+(\.\d+)*$/.test(name));
    versions.sort((a,b) => b.localeCompare(a,'en',{numeric:true}));
    for (const version of versions) {
      const candidate = path.join(directory, version, filename);
      if (await validExecutable(candidate)) return candidate;
    }
  } catch { /* Continue to the next installation. */ }
  return null;
}
async function resolveSelected(candidate) {
  if (typeof candidate !== 'string' || !path.isAbsolute(candidate) || !discordName.test(path.basename(candidate))) return null;
  const parent = path.dirname(candidate);
  // Squirrel updates replace app-* folders. Prefer the latest sibling build.
  if (/^app-\d+(\.\d+)*$/.test(path.basename(parent))) return findInDirectory(path.dirname(parent), path.basename(candidate));
  return await validExecutable(candidate) ? candidate : null;
}
module.exports = { validExecutable, findInDirectory, resolveSelected };
