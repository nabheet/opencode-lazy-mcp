import { readFileSync } from 'node:fs'
import { createSignal } from 'solid-js'
import { jsx } from '@opentui/solid/jsx-runtime'
import { formatRows } from './format.ts'
import { TUI_STATE_DIR, tuiStatePath } from '../state-bridge.ts'

function readState(): any {
  try {
    return JSON.parse(readFileSync(tuiStatePath(TUI_STATE_DIR), 'utf8'))
  } catch {
    return null
  }
}

export function renderRows(): string {
  const state = readState()
  const names = state ? Object.keys(state.servers ?? {}) : []
  return formatRows(state, names).join('\n')
}

export default {
  id: 'opencode-lazy-mcp.tui',
  setup(context: any) {
    // Slot claims must render renderables, and text only inside <text>.
    const [rows, setRows] = createSignal(renderRows())
    const render = () => jsx('text', { children: rows() })
    context.ui.slot({ append: 'home.footer.status', render })
    context.ui.slot({ append: 'sidebar.content', render })
    context.ui.slot({ append: 'app', render: () => null })
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [{
        id: 'lazy-mcp.status',
        title: 'Estado de lazy-mcp',
        slash: { name: 'lazy-mcp' },
        run: () => context.attention.notify({ title: 'lazy-mcp', body: renderRows() }),
      }],
    }))
    const timer = setInterval(() => { setRows(renderRows()) }, 2000)
    return () => clearInterval(timer)
  },
}
