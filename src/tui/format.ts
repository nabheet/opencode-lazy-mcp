const LABELS: Record<string, string> = {
  dormido: 'S sleep',
  activo: 'A active',
  enfermo: 'I ill',
}

export function formatRows(state: any, servers: string[]): string[] {
  if (!state) {
    return servers.map((name) => `mcp  ${String(name).padEnd(11)}normal   lazy no state`)
  }
  return servers.map((name) => {
    const s = state.servers?.[name]
    const label = LABELS[s?.status] ?? 'no state'
    let row = `mcp  ${String(name).padEnd(11)}normal   lazy ${label}`
    if (s?.calls) row += ` ${s.calls} calls`
    if (s?.lastError) row += ` ${s.lastError}`
    return row
  })
}
