import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, mkdir } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = async () => mkdtemp(join(tmpdir(), 'lazy-fix-'))

test('canonical state dir is shared by server and TUI', async () => {
  const bridge = await import('../src/state-bridge.ts?fix1')
  assert.equal(bridge.TUI_STATE_DIR, join(homedir(), '.local/share/opencode-lazy-mcp'))
  assert.equal(bridge.tuiStatePath(bridge.TUI_STATE_DIR), join(homedir(), '.local/share/opencode-lazy-mcp/tui-state.json'))
})

test('lastError is keyed by server, not global', async () => {
  const { writeTuiState, tuiStatePath } = await import('../src/state-bridge.ts?fix2')
  const dir = await tmp()
  writeTuiState({
    directory: dir,
    disabled: {},
    catalog: { a: {}, b: {} },
    stats: { calls: {}, failures: {}, lastErrors: { b: 'boom' } },
    health: {},
  })
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(tuiStatePath(dir), 'utf8'))
  assert.equal(data.servers.a.lastError, undefined)
  assert.equal(data.servers.b.lastError, 'boom')
})

test('TUI setup registers slots/command once and cleanup clears polling', async () => {
  const home = await tmp()
  const prevHome = process.env['HOME']
  const prevSet = globalThis.setInterval
  const prevClear = globalThis.clearInterval
  process.env['HOME'] = home
  let ticks = 0
  let cleared = 0
  globalThis.setInterval = () => { ticks += 1; return 1 }
  globalThis.clearInterval = () => { cleared += 1 }
  try {
    const mod = await import('../src/tui/index.ts?fix3')
    const bridge = await import('../src/state-bridge.ts?fix3')
    const dir = bridge.TUI_STATE_DIR
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'tui-state.json'), JSON.stringify({ servers: { time: { status: 'dormido', calls: 0 } } }))
    const slots = []
    let layerCalls = 0
    let commands = []
    const ctx = {
      ui: { slot: (o) => slots.push(o) },
      keymap: { layer: (fn) => { layerCalls += 1; commands = fn().commands } },
      attention: { notify: () => {} },
    }
    const cleanup = mod.default.setup(ctx)
    assert.deepEqual(slots.map((s) => s.append), ['home.footer.status', 'sidebar.content', 'app'])
    assert.equal(layerCalls, 1)
    assert.equal(commands.length, 1)
    assert.equal(typeof slots[0].render(), 'string')
    assert.match(slots[0].render(), /lazy S sleep/)
    assert.equal(ticks, 1)
    cleanup()
    assert.equal(cleared, 1)
    assert.equal(mod.default.id, 'opencode-lazy-mcp.tui')
  } finally {
    globalThis.setInterval = prevSet
    globalThis.clearInterval = prevClear
    if (prevHome === undefined) delete process.env['HOME']
    else process.env['HOME'] = prevHome
  }
})
