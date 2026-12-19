'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const source = file => fs.readFileSync(path.join(root, file), 'utf8')

test('仓库说明中的本地文档、源码和图片链接可访问', () => {
  const docs = fs.readdirSync(path.join(root, 'docs'), { recursive: true })
    .filter(name => name.endsWith('.md')).map(name => path.join('docs', name))
  for (const file of ['README.md', 'CHANGELOG.md', 'scripts/README.md', ...docs]) {
    for (const [, link, image] of source(file).matchAll(/\]\(([^)]+)\)|<img [^>]*?src="([^"]+)"/g)) {
      const href = link || image
      if (!href || /^(?:https?:|#)/.test(href)) continue
      const target = path.resolve(root, path.dirname(file), decodeURI(href.split('#')[0]))
      assert.ok(fs.existsSync(target), file + ' → ' + href)
    }
  }
})

test('npm 命令和各平台启动脚本都指向仓库内的工具', () => {
  const entry = text => text.match(/\bnode\s+"?(?:\.\/)?([^\s"]+\.cjs)\b/)?.[1]
  const pkg = JSON.parse(source('package.json'))
  for (const [key, command] of Object.entries(pkg.scripts)) {
    if (key === 'test') continue
    const file = entry(command)
    assert.ok(file && fs.existsSync(path.resolve(root, file)), command)
  }
  for (const platform of ['windows', 'unix']) {
    const dir = path.join('scripts', platform)
    for (const name of fs.readdirSync(path.join(root, dir))) {
      if (!/\.(cmd|sh)$/.test(name)) continue
      const file = entry(source(path.join(dir, name)))?.replaceAll('\\', '/')
      assert.ok(file && fs.existsSync(path.resolve(root, file)), name)
    }
  }
})
