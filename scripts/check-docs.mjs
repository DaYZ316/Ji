import {existsSync, readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {root} from './version.mjs';

export function brokenLinks(markdown, file) {
  const errors = [];
  let fence;
  const text = markdown.split(/\r?\n/).map((line) => {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = undefined;
      return '';
    }
    return fence ? '' : line;
  }).join('\n');
  const links = /!?\[[^\]]*\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\s*\)/g;
  for (const match of text.matchAll(links)) {
    const target = match[1] ?? match[2];
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) continue;
    try {
      const path = decodeURIComponent(target.split(/[?#]/)[0]);
      if (path && !existsSync(resolve(dirname(file), path))) errors.push(`${file} -> ${target}`);
    } catch {
      errors.push(`${file} -> ${target}（无效路径编码）`);
    }
  }
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      cwd: root,
      encoding: 'utf8'
    })
      .split('\0').filter((file) => file.endsWith('.md'));
    const errors = files.flatMap((file) => {
      const absolute = resolve(root, file);
      return brokenLinks(readFileSync(absolute, 'utf8'), absolute);
    });
    if (errors.length) throw new Error(`失效的文档链接：\n${errors.join('\n')}`);
    console.log(`文档链接检查通过：${files.length} 份 Markdown`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
