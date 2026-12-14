import test from 'node:test'
import assert from 'node:assert/strict'
import { formatRows } from '../src/tui/format.ts'

test('renders normal rows with lazy marker and errors', () => {
  const state = { servers: {
    time: { managed: true, disabled: true, status: 'dormido', calls: 0, failures: 0 },
    memory: { managed: true, disabled: false, status: 'enfermo', calls: 3, failures: 1, lastError: 'timeout' },
  }}
  const rows = formatRows(state, ['time', 'memory'])
  assert.match(rows[0], /^mcp\s+time\s+normal\s+lazy S sleep/)
  assert.match(rows[1], /lazy I ill/)
  assert.match(rows[1], /timeout/)
})
test('missing state file yields safe row', () => {
  assert.deepEqual(formatRows(null, ['time']), ['mcp  time       normal   lazy no state'])
})
