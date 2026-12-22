import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseVersion} from './version.mjs';

const CHECKSUM_HEADING = '### 安装包校验';

export function computeFileSha256(filePath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex');
}

function formatMegabytes(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripChecksumSection(notes) {
  const raw = String(notes ?? '').replace(/\r/g, '').trim();
  const headingIndex = raw.indexOf(CHECKSUM_HEADING);
  return (headingIndex >= 0 ? raw.slice(0, headingIndex) : raw).trim();
}

export function buildReleaseManifest({
  version,
  versionCode,
  tagName,
  publishedAt,
  notes,
  apkName,
  apkSize,
  apkSha256,
}) {
  parseVersion(version);
  const parsedCode = Number(versionCode);
  if (!Number.isInteger(parsedCode) || parsedCode <= 0) {
    throw new Error(`无效的 versionCode：${versionCode}`);
  }
  if (!tagName || !tagName.startsWith('v')) {
    throw new Error(`无效的 Release 标签：${tagName}`);
  }
  if (!apkName || !apkName.endsWith('.apk')) {
    throw new Error(`无效的 APK 文件名：${apkName}`);
  }
  if (!Number.isFinite(apkSize) || apkSize <= 0) {
    throw new Error(`无效的 APK 体积：${apkSize}`);
  }
  if (!/^[a-f0-9]{64}$/i.test(apkSha256)) {
    throw new Error(`无效的 SHA-256 摘要：${apkSha256}`);
  }
  return {
    version,
    versionCode: parsedCode,
    tagName,
    publishedAt: publishedAt || new Date().toISOString(),
    notes: stripChecksumSection(notes),
    apk: {
      name: apkName,
      size: apkSize,
      sha256: apkSha256.toLowerCase(),
    },
  };
}

export function buildPublicReleaseBody(notes, {apkName, apkSize, apkSha256}) {
  const cleanNotes = stripChecksumSection(notes);
  const normalizedHash = apkSha256.toLowerCase();
  const section = [
    CHECKSUM_HEADING,
    '',
    `- 安装包：\`${apkName}\``,
    `- 文件大小：${formatMegabytes(apkSize)}（${apkSize} 字节）`,
    `- SHA-256：\`${normalizedHash}\``,
  ].join('\n');
  return cleanNotes ? `${cleanNotes}\n\n${section}\n` : `${section}\n`;
}

function runGh(args, token) {
  return execFileSync('gh', args, {
    encoding: 'utf8',
    env: {...process.env, GH_TOKEN: token},
  }).trim();
}

function releaseExists(publicRepo, tagName, token) {
  const result = spawnSync('gh', ['release', 'view', tagName, '--repo', publicRepo, '--json', 'tagName'], {
    encoding: 'utf8',
    env: {...process.env, GH_TOKEN: token},
  });
  if (result.error) throw result.error;
  if (result.status === 0) return true;
  if (/release not found|HTTP 404/i.test(result.stderr)) return false;
  throw new Error(result.stderr || `查询公开 Release ${tagName} 失败`);
}

function syncPublicRelease() {
  const env = process.env;
  const tagName = (env.TARGET_TAG ?? '').trim();
  const publicRepo = (env.PUBLIC_REPO || env.GITHUB_REPOSITORY || 'DaYZ316/Ji').trim();
  const token = (env.PUBLIC_GH_TOKEN || env.GH_TOKEN || '').trim();
  const apkPath = (env.APK_PATH ?? '').trim();
  const versionCode = (env.VERSION_CODE ?? '').trim();
  const releaseTitle = (env.RELEASE_TITLE ?? '').trim() || `${tagName}：迹版本发布`;
  const releaseNotesFile = (env.RELEASE_NOTES_FILE ?? '').trim();
  const isPrerelease = env.IS_PRERELEASE === 'true';
  const allowDevApk = env.ALLOW_DEV_APK === 'true';

  if (!tagName.startsWith('v')) throw new Error(`TARGET_TAG 必须以 v 开头：${tagName}`);
  if (!publicRepo.includes('/')) throw new Error(`PUBLIC_REPO 格式无效：${publicRepo}`);
  if (!token) throw new Error('缺少 PUBLIC_GH_TOKEN 或 GH_TOKEN');
  if (!apkPath || !existsSync(apkPath)) throw new Error(`APK 文件不存在：${apkPath}`);
  const apkName = basename(apkPath);
  if (!apkName.endsWith('.apk')) throw new Error(`仅支持同步 .apk 文件：${apkName}`);
  if (!allowDevApk && apkName.includes('-dev-webview.apk')) {
    throw new Error(`拒绝同步未正式签名的 dev 体验包到公开仓库：${apkName}`);
  }
  const version = tagName.slice(1);
  parseVersion(version);

  const apkSize = statSync(apkPath).size;
  const apkSha256 = computeFileSha256(apkPath);
  const notes = releaseNotesFile && existsSync(releaseNotesFile)
    ? readFileSync(releaseNotesFile, 'utf8')
    : '';

  const manifest = buildReleaseManifest({
    version,
    versionCode,
    tagName,
    publishedAt: env.PUBLISHED_AT || new Date().toISOString(),
    notes,
    apkName,
    apkSize,
    apkSha256,
  });
  const body = buildPublicReleaseBody(notes, {apkName, apkSize, apkSha256});

  const workDir = mkdtempSync(join(tmpdir(), 'ji-public-release-'));
  try {
    const manifestPath = join(workDir, 'release-manifest.json');
    const notesPath = join(workDir, 'release-notes.md');
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    writeFileSync(notesPath, body);

    if (releaseExists(publicRepo, tagName, token)) {
      runGh(
        ['release', 'edit', tagName, '--repo', publicRepo, '--title', releaseTitle, '--notes-file', notesPath],
        token,
      );
      runGh(
        ['release', 'upload', tagName, apkPath, manifestPath, '--repo', publicRepo, '--clobber'],
        token,
      );
      console.log(`已更新公开 Release：${publicRepo}@${tagName}`);
    } else {
      const args = [
        'release',
        'create',
        tagName,
        apkPath,
        manifestPath,
        '--repo',
        publicRepo,
        '--title',
        releaseTitle,
        '--notes-file',
        notesPath,
      ];
      if (isPrerelease) args.push('--prerelease');
      const url = runGh(args, token);
      console.log(`已创建公开 Release：${url}`);
    }
  } finally {
    rmSync(workDir, {recursive: true, force: true});
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    syncPublicRelease();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
