# TUI overlay para opencode-lazy-mcp

## Intención

El usuario quiere seguir viendo los MCP como se muestran sin el plugin, con un marcador al lado que indique que lazy-mcp gestiona su desactivación. Motivo literal: «quiero seguir viendo todos los errores, y no que se desactive y no sepa si estan fallando».

## Goals

- Filas MCP normales, no desactivadas, más indicador `lazy S sleep | A active | I ill` con llamadas y errores.
- Slots `home.footer.status` y `sidebar.content`; comando `/lazy-mcp`.
- Leer estado compartido `disabled/configs/catalog/stats/health` sin escribirlo.
- Valer en OpenCode Bionic/Termux y en escritorio.

## Non-goals / anti-goals

- No tocar `disabled` ni la alternancia de salud en `src/index.ts:176-193`, `:330-331`, `:386-390`, `:558-624`.
- No duplicar la lógica de proxy de tools en `src/index.ts:451`.
- No reemplazar la TUI nativa de OpenCode: es añadido vía slots/command.

## Constraints

- Overlay de **sólo lectura**. Cero escritura de `disabled`.
- Reutilizar el estado existente del plugin; no duplicar catalog ni health.
- Sin secretos literales; `{env:NOMBRE}` si hiciera falta.
- Sin commit/push/publish ni instalaciones reales sin OK explícito. Sin git destructivo.
- Chisle activo: prosa terse, diff mínimo, deletion over addition.

## Approaches

1. **Overlay de sólo lectura** (elegido): nueva TUI lee el mismo estado y pinta filas normales + marcador. Conserva visibilidad de errores; no interfiere con health ni proxy.
2. Cambiar el mecanismo `disabled` para que OpenCode no marque los MCP como desactivados: descartado. Ocultaría fallos y rompería la razón de ser del plugin; además duplicaría lógica de activación.
3. No añadir TUI y delegar a `/lazy-mcp-status`: descartado. No resuelve la petición de ver el marcador junto a las filas MCP.

## Decidido

- `exports['./tui'] -> ./dist/tui.js`.
- Slots `home.footer.status` y `sidebar.content`.
- Comando `/lazy-mcp`.
- Estado compartido: `disabled`, `configs`, `catalog`, `stats`, `health`.
- Estados: `dormido -> S sleep`, `activo -> A active`, `enfermo -> I ill`.
- Sketch aprobado:

```text
mcp  time       normal   lazy S sleep
     context7   normal   lazy A active 3 calls
     memory     normal   lazy I ill
```

## Left to builder

- Implementar `src/tui/` con el overlay y el comando.
- Exponer el estado del plugin sin mutarlo.
- Compilar con esbuild y verificar forma de plugin V2 (default export, slots, command).
- Tests acotados; sin tocar `index.ts:176-193` ni `:451`.
- No commitear ni publicar sin autorización.
