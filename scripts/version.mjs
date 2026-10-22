import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
const appVersion = /(<artifactId>ji-backend<\/artifactId>\s*<version>)([^<]+)(<\/version>)/;

export function parseVersion(value) {
  const match = semver.exec(value);
  if (!match || match[0] !== value) throw new Error(`无效的 SemVer：${value}`);
  return { value, prerelease: Boolean(match[4]) };
}

function readVersions(directory) {
  const frontendPath = join(directory, 'frontend/package.json');
  const backendPath = join(directory, 'backend/pom.xml');
  const frontend = JSON.parse(readFileSync(frontendPath, 'utf8'));
  const backend = readFileSync(backendPath, 'utf8');
  const match = appVersion.exec(backend);
  if (!match) throw new Error('未找到 ji-backend 应用版本');
  return { frontendPath, backendPath, frontend, backend, backendVersion: match[2] };
}

export function checkVersions(directory = root) {
  const version = readFileSync(join(directory, 'VERSION'), 'utf8').trim();
  parseVersion(version);
  const { frontend, backendVersion } = readVersions(directory);
  if (frontend.version !== version || backendVersion !== version) {
    throw new Error(`版本不一致：VERSION=${version}，前端=${frontend.version}，后端=${backendVersion}`);
  }
  return version;
}

export function setVersion(version, directory = root) {
  parseVersion(version);
  const { frontendPath, backendPath, frontend, backend } = readVersions(directory);
  frontend.version = version;
  writeFileSync(frontendPath, `${JSON.stringify(frontend, null, 2)}\n`);
  writeFileSync(backendPath, backend.replace(appVersion, (_, before, old, after) => before + version + after));
  writeFileSync(join(directory, 'VERSION'), `${version}\n`);
  return checkVersions(directory);
}

export function releaseNotes(version, directory = root) {
  if (checkVersions(directory) !== version) throw new Error('发布输入与 VERSION 不一致');
  const changelog = readFileSync(join(directory, 'CHANGELOG.md'), 'utf8').replace(/\r/g, '');
  const sections = changelog.split(/^## /m).slice(1);
  const section = sections.find((entry) => entry.split('\n')[0].startsWith(`[${version}] - `));
  if (!section || !/^\[[^\]]+\] - \d{4}-\d{2}-\d{2}\n/.test(section)) {
    throw new Error(`缺少带日期的 ${version} 更新日志`);
  }
  const notes = section.slice(section.indexOf('\n') + 1).trim();
  if (!/^[-*] .*\p{Script=Han}/mu.test(notes)) throw new Error('更新日志必须包含中文变更条目');
  return notes;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const command = process.argv[2] ?? 'check';
    if (command === 'check') console.log(`版本一致：${checkVersions()}`);
    else if (command === 'set' && process.argv[3]) console.log(`版本已同步：${setVersion(process.argv[3])}`);
    else if (command === 'release-check' && process.argv[3]) console.log(releaseNotes(process.argv[3]));
    else throw new Error('用法：node scripts/version.mjs check | set 版本号 | release-check 版本号');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
