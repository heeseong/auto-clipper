// '내 스타일 전용' 모드의 스타일 결정 규칙: 고른 내 스타일 → 마지막 내 스타일 → 기본 스타일(classic).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { runInSandbox } = require('./vm-sandbox.cjs')
const ts = require('typescript')

function load(storage) {
  const exports = {}
  const source = fs.readFileSync(path.join(__dirname, '../src/features/studio/editingStyle.ts'), 'utf8')
  runInSandbox(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, localStorage: storage })
  return exports
}

function memoryStorage() {
  const data = new Map()
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
    removeItem: key => { data.delete(key) },
  }
}

test('without the build flag the upstream default stays editorial', () => {
  const style = load(memoryStorage())
  assert.equal(style.OWN_STYLES_ONLY, false)
  assert.equal(style.chosenTemplate(undefined), 'editorial')
})

test('own style mode falls back to classic, then remembers the last own style', () => {
  const style = load(memoryStorage())
  assert.equal(style.ownStyleTemplate(undefined), 'classic')
  assert.equal(style.ownStyleTemplate('editorial'), 'classic')
  style.writeActiveOwnStyle('clone_neon_ab12')
  assert.equal(style.readActiveOwnStyle(), 'clone_neon_ab12')
  assert.equal(style.ownStyleTemplate(undefined), 'clone_neon_ab12')
  assert.equal(style.ownStyleTemplate('street'), 'clone_neon_ab12')
  assert.equal(style.ownStyleTemplate('classic'), 'classic')
  assert.equal(style.ownStyleTemplate('clone_other_cd34'), 'clone_other_cd34')
  style.writeActiveOwnStyle(null)
  assert.equal(style.readActiveOwnStyle(), null)
  assert.equal(style.ownStyleTemplate(undefined), 'classic')
})

test('built-in ids are never remembered as an own style', () => {
  const style = load(memoryStorage())
  style.writeActiveOwnStyle('editorial')
  assert.equal(style.readActiveOwnStyle(), null)
})

test('only cloned, installed templates count as own styles', () => {
  const style = load(memoryStorage())
  assert.equal(style.isOwnStyleItem({ source: 'installed', tags: ['custom', 'cloned'] }), true)
  assert.equal(style.isOwnStyleItem({ source: 'installed', tags: ['gaming'] }), false)
  assert.equal(style.isOwnStyleItem({ source: 'builtin', tags: ['cloned'] }), false)
  assert.equal(style.isOwnStyleItem({ source: 'remote', tags: ['cloned'] }), false)
})
