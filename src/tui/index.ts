import { readFileSync } from 'node:fs'
import { formatRows } from './format.ts'
import { TUI_STATE_DIR, tuiStatePath } from '../state-bridge.ts'

function readState(): any {
  try {
    return JSON.parse(readFileSync(tuiStatePath(TUI_STATE_DIR), 'utf8'))
  } catch {
    return null
  }
}

function renderRows(): string {
  const state = readState()
  const names = state ? Object.keys(state.servers ?? {}) : []
  return formatRows(state, names).join('\n')
}

export default {
  id: 'opencode-lazy-mcp.tui',
  setup(context: any) {
    const render = () => renderRows()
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
    const timer = setInterval(() => { void render() }, 2000)
    return () => clearInterval(timer)
  },
}
