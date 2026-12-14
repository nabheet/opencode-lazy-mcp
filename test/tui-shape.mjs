import test from 'node:test'
import assert from 'node:assert/strict'

test('tui and server dist expose valid V2 plugin shapes', async () => {
  const tui = (await import('../dist/tui.js')).default
  assert.equal(tui.id, 'opencode-lazy-mcp.tui')
  assert.equal(typeof tui.setup, 'function')
  const server = (await import('../dist/index.js')).default
  assert.equal(server.id, 'opencode-lazy-mcp')
})
