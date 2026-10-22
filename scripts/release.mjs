import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVersion, releaseNotes } from './version.mjs';

export function checkReleaseTarget(head, tagSha, releaseExists) {
  if (releaseExists) throw new Error('Release 已存在，禁止覆盖');
  if (tagSha && tagSha !== head) throw new Error('标签指向其他提交，禁止覆盖');
  return tagSha ? 'resume' : 'create';
}

function run(command, args) {
  return execFileSync(command, args, { encoding: 'utf8' }).trim();
}

function publish() {
  const env = process.env;
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || env.GITHUB_REF !== 'refs/heads/main') {
    throw new Error('只允许从 main 手动触发发布工作流');
  }
  const version = env.RELEASE_VERSION;
  const { prerelease } = parseVersion(version);
  const notes = releaseNotes(version);
  const head = run('git', ['rev-parse', 'HEAD']);
  if (head !== env.GITHUB_SHA) throw new Error('检出的提交与通过检查的提交不一致');
  const tag = `v${version}`;
  const lookup = spawnSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/releases/tags/${encodeURIComponent(tag)}`], { encoding: 'utf8' });
  if (lookup.error) throw lookup.error;
  if (lookup.status !== 0 && !/\(HTTP 404\)/.test(lookup.stderr)) throw new Error(lookup.stderr || '查询 Release 失败');

  run('git', ['fetch', 'origin', '--tags']);
  const remote = run('git', ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`, `refs/tags/${tag}^{}`]);
  const refs = remote.split('\n').filter(Boolean).map((line) => line.split(/\s+/));
  const tagSha = refs.find(([, ref]) => ref.endsWith('^{}'))?.[0] ?? refs[0]?.[0];
  const action = checkReleaseTarget(head, tagSha, lookup.status === 0);
  if (action === 'create') {
    run('git', ['config', '--local', 'user.name', 'github-actions[bot]']);
    run('git', ['config', '--local', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
    run('git', ['tag', '-a', tag, head, '-m', `发布 ${tag}`]);
    run('git', ['push', 'origin', `refs/tags/${tag}`]);
  }
  const notesPath = join(mkdtempSync(join(tmpdir(), 'ji-release-')), 'notes.md');
  writeFileSync(notesPath, notes + '\n');
  const title = version === '0.0.1' ? `${tag}：项目框架基线` : `${tag}：迹版本发布`;
  const args = ['release', 'create', tag, '--repo', env.GITHUB_REPOSITORY, '--verify-tag', '--title', title, '--notes-file', notesPath];
  if (prerelease) args.push('--prerelease');
  console.log(run('gh', args));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    publish();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
