import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {validateCommit} from './check-commit.mjs';
import {checkVersions, parseVersion, releaseNotes, setVersion} from './version.mjs';
import {brokenLinks} from './check-docs.mjs';
import {checkReleaseTarget} from './release.mjs';
import {buildPublicReleaseBody, buildReleaseManifest} from './sync-public-release.mjs';

test('中文 Conventional Commits 支持范围、破坏性标记和正文', () => {
  for (const message of ['chore: 初始化迹项目框架及版本管理', 'feat(training)!: 修改训练记录结构\n\nBREAKING CHANGE: 需要迁移记录', 'fix: 修复 Token 失效']) {
    assert.deepEqual(validateCommit(message), []);
  }
});

test('错误类型、缺少分隔符、纯英文和未空行正文被拒绝', () => {
  for (const message of ['初始化项目', 'update: 修改项目', 'feat: add training', 'feat:添加计划', 'fix: 修复问题\n未空行正文']) {
    assert.ok(validateCommit(message).length, message);
  }
});

test('SemVer 支持预发布与构建元数据，拒绝不完整版本和前导零', () => {
  for (const version of ['0.0.1', '1.2.3-alpha.1', '0.1.0-beta.2', '1.0.0-rc.1+build.7', '1.0.0+build-with-hyphen']) {
    assert.equal(parseVersion(version).value, version);
  }
  assert.equal(parseVersion('1.0.0+build-with-hyphen').prerelease, false);
  for (const version of ['v0.0.1', '1.2', '01.2.3', '1.2.3-SNAPSHOT.01', '1.2.3-', '1.2.3\n']) {
    assert.throws(() => parseVersion(version), version);
  }
});

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'ji-tooling-test-'));
  t.after(() => {
    // 只清理本测试创建并核验过的目录。
    const base = resolve(tmpdir()) + (process.platform === 'win32' ? '\\' : '/');
    assert.ok(resolve(directory).startsWith(base));
    assert.ok(directory.startsWith(join(tmpdir(), 'ji-tooling-test-')));
    rmSync(directory, {recursive: true});
  });
  mkdirSync(join(directory, 'frontend'));
  mkdirSync(join(directory, 'backend'));
  writeFileSync(join(directory, 'VERSION'), '0.0.1\n');
  writeFileSync(join(directory, 'frontend/package.json'), JSON.stringify({
    name: 'ji-frontend',
    version: '0.0.1',
    dependencies: {react: '^19.3.1'}
  }));
  writeFileSync(join(directory, 'backend/pom.xml'), '<project><parent><version>4.1.1</version></parent><artifactId>ji-backend</artifactId><version>0.0.1</version></project>');
  return directory;
}

test('版本不一致只读检查失败，同步仅改变应用版本', (t) => {
  const directory = fixture(t);
  writeFileSync(join(directory, 'VERSION'), '0.0.2\n');
  const before = readFileSync(join(directory, 'frontend/package.json'), 'utf8');
  assert.throws(() => checkVersions(directory), /版本不一致/);
  assert.equal(readFileSync(join(directory, 'frontend/package.json'), 'utf8'), before);
  setVersion('0.0.2', directory);
  assert.equal(checkVersions(directory), '0.0.2');
  assert.match(readFileSync(join(directory, 'backend/pom.xml'), 'utf8'), /<parent><version>4.1.1<\/version>/);
  assert.equal(JSON.parse(readFileSync(join(directory, 'frontend/package.json'), 'utf8')).dependencies.react, '^19.3.1');
});

test('发布日志要求匹配版本、日期和中文条目', (t) => {
  const directory = fixture(t);
  const file = join(directory, 'CHANGELOG.md');
  for (const content of ['## [0.0.2] - 2026-10-23\n- 添加功能', '## [0.0.1]\n- 添加功能', '## [0.0.1] - 2026-10-23\n', '## [0.0.1] - 2026-10-23\n- English only']) {
    writeFileSync(file, content);
    assert.throws(() => releaseNotes('0.0.1', directory));
  }
  writeFileSync(file, '## [0.0.1] - 2026-10-23\n- 框架基线\n\n## [0.0.0] - 2026-10-22\n- 旧记录\n');
  assert.equal(releaseNotes('0.0.1', directory), '- 框架基线');
  assert.throws(() => releaseNotes('0.0.2', directory), /VERSION/);
});

test('文档检查发现失效链接，忽略网址、锚点和代码围栏', (t) => {
  const directory = fixture(t);
  const file = join(directory, 'README.md');
  writeFileSync(file, '文档');
  assert.deepEqual(brokenLinks('[版本](VERSION) [锚点](#标题) [网址](https://example.com)\n~~~\n[示例](missing.md)\n~~~', file), []);
  assert.equal(brokenLinks('[错误](missing.md)', file).length, 1);
  assert.equal(brokenLinks('[错误](bad%ZZ.md)', file).length, 1);
});

test('发布禁止覆盖，允许为同一提交已有标签补建 Release', () => {
  assert.equal(checkReleaseTarget('abc', undefined, false), 'create');
  assert.equal(checkReleaseTarget('abc', 'abc', false), 'resume');
  assert.throws(() => checkReleaseTarget('abc', 'def', false), /其他提交/);
  assert.throws(() => checkReleaseTarget('abc', 'abc', true), /禁止覆盖/);
});

test('公开分发清单与校验附注保持幂等且校验字段', () => {
  const sha = 'A'.repeat(64);
  const manifest = buildReleaseManifest({
    version: '0.5.7',
    versionCode: 5070,
    tagName: 'v0.5.7',
    publishedAt: '2026-12-21T10:00:00Z',
    notes: '- 优化后台提醒\n\n### 安装包校验\n\n旧校验',
    apkName: 'ji-android-0.5.7-webview.apk',
    apkSize: 2621440,
    apkSha256: sha,
  });
  assert.equal(manifest.versionCode, 5070);
  assert.equal(manifest.notes, '- 优化后台提醒');
  assert.equal(manifest.apk.sha256, 'a'.repeat(64));
  assert.throws(() => buildReleaseManifest({...manifest, apkName: 'bad.aab', apkSize: 10, apkSha256: sha}));
  assert.throws(() => buildReleaseManifest({...manifest, apkName: 'ok.apk', apkSize: 10, apkSha256: 'short'}));

  const body = buildPublicReleaseBody('- 优化后台提醒\n\n### 安装包校验\n\n旧内容', {
    apkName: 'ji-android-0.5.7-webview.apk',
    apkSize: 2621440,
    apkSha256: sha,
  });
  assert.equal((body.match(/### 安装包校验/g) ?? []).length, 1);
  assert.match(body, /2\.50 MB/);
  assert.match(body, new RegExp(`\`${'a'.repeat(64)}\``));
});
