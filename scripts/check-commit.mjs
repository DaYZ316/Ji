import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function validateCommit(message) {
  const lines = message.replace(/\r/g, '').trimEnd().split('\n');
  const match = /^(feat|fix|docs|chore|refactor|test|ci|build|style|perf|revert)(\([a-z0-9][a-z0-9./_-]*\))?!?: (\S.*)$/.exec(lines[0]);
  if (!match) return ['标题必须采用 type(scope): 中文描述，scope 可省略'];
  const errors = [];
  if (!/\p{Script=Han}/u.test(match[3])) errors.push('标题描述必须包含中文');
  if (lines.length > 1 && lines[1] !== '') errors.push('标题与正文之间必须空一行');
  return errors;
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function check(message, label) {
  const errors = validateCommit(message);
  if (errors.length) throw new Error(`${label}：${errors.join('；')}`);
}

function checkCI() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  let revision = 'HEAD';
  if (event.pull_request) {
    check(event.pull_request.title, 'PR 标题');
    revision = `${event.pull_request.base.sha}..${event.pull_request.head.sha}`;
  } else if (event.after) {
    revision = /^0+$/.test(event.before) ? event.after : `${event.before}..${event.after}`;
  }
  const commits = git('rev-list', '--no-merges', revision).split('\n').filter(Boolean);
  for (const sha of commits) check(git('show', '-s', '--format=%B', sha), sha);
  console.log(`中文提交检查通过：${commits.length} 项`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv[2] === '--ci') checkCI();
    else if (process.argv[2] === '--file' && process.argv[3]) {
      check(readFileSync(process.argv[3], 'utf8'), '提交消息');
      console.log('中文提交检查通过');
    } else throw new Error('用法：node scripts/check-commit.mjs --file 消息文件 或 --ci');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
