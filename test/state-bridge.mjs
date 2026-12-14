import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeTuiState, tuiStatePath } from '../src/state-bridge.ts'

const tmpDir = () => mkdtemp(join(tmpdir(), 'lazy-tui-'))

test('writes atomic bridge file with statuses', async () => {
  const dir = await tmpDir()
  writeTuiState({
    directory: dir,
    disabled: { time: true, memory: false },
    catalog: new Map([['time', {}], ['memory', {}]]),
    stats: { calls: 3, failures: 1, lastError: 'timeout' },
    health: { time: { healthy: true }, memory: { healthy: false } },
  })
  const data = JSON.parse(await readFile(tuiStatePath(dir), 'utf8'))
  assert.equal(data.servers.time.status, 'dormido')
  assert.equal(data.servers.memory.status, 'enfermo')
  assert.equal(data.servers.memory.calls, 3)
  assert.equal(data.servers.memory.lastError, 'timeout')
})
