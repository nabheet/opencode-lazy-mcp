import { mkdirSync, renameSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

export const TUI_STATE_DIR = join(homedir(), ".local/share/opencode-lazy-mcp")

export function tuiStatePath(directory: string): string {
  return join(directory, "tui-state.json")
}

type BridgeOpts = {
  directory: string
  disabled: Record<string, boolean>
  catalog: Record<string, unknown>
  stats: Record<string, any>
  health?: Record<string, any>
}

export function writeTuiState(opts: BridgeOpts): void {
  const { directory, disabled, catalog, stats, health } = opts
  const names = new Set([
    ...Object.keys(catalog ?? {}),
    ...Object.keys(disabled ?? {}),
  ])
  const servers: Record<string, unknown> = {}
  for (const name of names) {
    const calls = typeof stats?.calls === "number" ? stats.calls : stats?.calls?.[name] ?? 0
    const failures = typeof stats?.failures === "number" ? stats.failures : stats?.failures?.[name] ?? 0
    const h = health?.[name]
    const lastError = stats?.lastErrors?.[name] ?? stats?.lastError
    let status = "activo"
    if (disabled?.[name] === true) status = "dormido"
    else if (h?.healthy === false || h?.ok === false || failures > 0) status = "enfermo"
    servers[name] = {
      managed: Object.prototype.hasOwnProperty.call(catalog ?? {}, name),
      disabled: disabled?.[name] === true,
      status,
      calls,
      failures,
      ...(lastError ? { lastError: String(lastError) } : {}),
    }
  }
  mkdirSync(directory, { recursive: true })
  const final = tuiStatePath(directory)
  const tmp = `${final}.tmp`
  writeFileSync(tmp, JSON.stringify({ updatedAt: Date.now(), servers }, null, 2), "utf8")
  renameSync(tmp, final)
}
