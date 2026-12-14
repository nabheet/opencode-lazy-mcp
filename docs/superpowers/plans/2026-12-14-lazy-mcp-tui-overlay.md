# lazy-mcp TUI Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir un overlay TUI de sólo lectura que muestre los MCP como filas normales con un marcador `lazy:` que indique que opencode-lazy-mcp gestiona su desactivación, estado y errores.

**Architecture:** El plugin server escribe un fichero puente de estado (`tui-state.json`) con los datos ya existentes (`disabled`, `catalog`, `stats`, `health`) sin modificar su lógica. El plugin TUI lee ese fichero y la config/manifiesto MCP, y renderiza filas en slots de OpenCode V2. Server y TUI pueden correr en procesos distintos, por eso el puente es un fichero, no memoria compartida.

**Tech Stack:** TypeScript, Node ESM, OpenCode V2 plugin API (`context.ui.slot`, `context.keymap.layer`, `context.attention.notify`), SolidJS + @opentui/solid para JSX, esbuild para bundle, tests `node --experimental-strip-types test/*.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-14-lazy-mcp-tui-overlay-design.md`

## Global Constraints

- Sólo lectura del overlay: **cero escritura** de `disabled`, `catalog`, `health` ni lógica de proxy.
- No modificar `src/index.ts:176-193`, `:330-331`, `:386-390`, `:558-624` ni `:451` salvo para **añadir** la llamada al puente de estado.
- Sin secretos literales; valores sensibles sólo como `{env:NOMBRE}`.
- Debe funcionar en OpenCode Bionic/Termux y en escritorio.
- Sin commit, push, publish ni instalación real sin autorización explícita. Sin operaciones git destructivas.
- Estilo Chisle: prosa terse, diff mínimo, deletion over addition.

## Review Focus

- UC1: `disabled[name] === true` pero servidor sano → la fila debe verse normal con marcador `lazy S sleep`, nunca como MCP desactivado. Test en Task 2.
- UC2: `health[name].healthy === false` o `failures > 0` → marcador `lazy I ill` con errores visibles. Test en Task 2.
- UC3: el fichero puente no existe aún → TUI debe renderizar lista vacía o marcador `lazy no state`, sin lanzar. Test en Task 2.
- UC4: Call count / lastError del estado → se muestran en la fila sin duplicar lógica de proxy. Test en Task 2.
- UC5: Procesos distintos server/TUI → el estado se comparte por fichero atómico, no por variable de módulo. Test en Task 1.

---

### Task 1: State bridge

**Files:**
- Create: `src/state-bridge.ts`
- Modify: `src/index.ts`
- Test: `test/state-bridge.mjs`

**Interfaces:**
- Consumes: `disabled`, `configs`, `catalog`, `stats`, `health` ya presentes en `setup(ctx)` de `src/index.ts`.
- Produces: `writeTuiState(opts)` y `tuiStatePath(directory)`; fichero `~/.local/share/opencode-lazy-mcp/tui-state.json` con `{ updatedAt, servers: { [name]: { managed, disabled, status, calls, failures, lastError? } } }`.

- [ ] **Step 1: Write the failing test**

```js
import { writeTuiState, tuiStatePath } from '../src/state-bridge.ts'
test('writes atomic bridge file with statuses', async () => {
  const dir = tmpDir()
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test test/state-bridge.mjs`
Expected: FAIL, `writeTuiState` no exportado.

- [ ] **Step 3: Implement `src/state-bridge.ts`**

Exportar `tuiStatePath(directory)` = `join(directory, 'tui-state.json')`. Exportar `writeTuiState(opts)` que deriva `status`: `disabled[name] === true` → `dormido`; `health[name]?.healthy === false` o `failures > 0` → `enfermo`; si no → `activo`. Escribir atómico: `tui-state.json.tmp` + `rename`. No lanzar si `directory` no existe: crear con `mkdir(..., {recursive:true})`.

- [ ] **Step 4: Add bridge calls in `src/index.ts` without changing existing logic**

Tras el transform de `mcp` (después de `:193`) y tras cada bloque de health (`:331`, `:390`, `:624`), añadir una única llamada `writeTuiState({...})` con los mismos `disabled/configs/catalog/stats/health`. No tocar el valor de `disabled` ni el orden de reloads.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --experimental-strip-types --test test/state-bridge.mjs`
Expected: PASS, 1 test.

- [ ] **Step 6: No commit**

Dejar cambios en el árbol. No `git add`/`git commit`.

---

### Task 2: TUI overlay

**Files:**
- Create: `src/tui/index.ts`
- Create: `src/tui/format.ts`
- Modify: `package.json`
- Test: `test/tui-overlay.mjs`

**Interfaces:**
- Consumes: `tui-state.json` de Task 1; `~/.config/opencode/mcp-discovery/manifest.json` o `mcp.servers` de `opencode.json` para la lista de nombres.
- Produces: `exports['./tui'] -> ./dist/tui.js`; default export `{ id: 'opencode-lazy-mcp.tui', setup }`; filas formateadas por `formatRows(state, servers)`.

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test test/tui-overlay.mjs`
Expected: FAIL, `formatRows` no exportado.

- [ ] **Step 3: Implement `src/tui/format.ts`**

`formatRows(state, servers): string[]`. Por cada nombre: `mcp  <name pad 12> normal   lazy <S sleep|A active|I ill>`; mapear `status`: `dormido -> S sleep`, `activo -> A active`, `enfermo -> I ill`. Añadir ` <calls> calls` y ` <lastError>` si existen. `state === null` → `lazy no state`. No leer `disabled` para ocultar filas: siempre mostrar `normal`.

- [ ] **Step 4: Implement `src/tui/index.ts`**

Default export `{ id: 'opencode-lazy-mcp.tui', setup(context) }`. En `setup`: registrar slot `home.footer.status` y `sidebar.content` con `context.ui.slot({ append, render })`; registrar command `/lazy-mcp` dentro de `context.ui.slot({ append: 'app', render: () => { context.keymap.layer(() => ({ mode: 'global', commands: [{ id: 'lazy-mcp.status', title: 'Estado de lazy-mcp', slash: { name: 'lazy-mcp' }, run: () => context.attention.notify({ title: 'lazy-mcp', body: formatRows(readState(), managedNames()).join('\n') }) }] })); return null } })`. Render usa SolidJS `<text>` con cada fila. Leer `tui-state.json` desde la misma ruta de Task 1; si falla, pasar `null`. Devolver función de cleanup que cancela el polling.

- [ ] **Step 5: Update `package.json`**

Añadir `exports['./tui'] = './dist/tui.js'`; añadir deps `solid-js`, `@opentui/solid` y peer `@opentui/core`; añadir devDep `esbuild`. No cambiar `exports['.']`.

- [ ] **Step 6: Run tests to verify they pass**

Run: `node --experimental-strip-types --test test/tui-overlay.mjs`
Expected: PASS, 2 tests.

- [ ] **Step 7: No commit**

Dejar cambios en el árbol.

---

### Task 3: Build and shape verification

**Files:**
- Modify: `package.json`
- Test: `test/tui-shape.mjs`

**Interfaces:**
- Consumes: `src/tui/index.ts`, `src/state-bridge.ts`, `src/index.ts`.
- Produces: `dist/tui.js`, `dist/index.js`; verificación de forma V2.

- [ ] **Step 1: Write the failing shape test**

```js
const tui = (await import('../dist/tui.js')).default
assert.equal(tui.id, 'opencode-lazy-mcp.tui')
assert.equal(typeof tui.setup, 'function')
const server = (await import('../dist/index.js')).default
assert.equal(server.id, 'opencode-lazy-mcp')
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test test/tui-shape.mjs`
Expected: FAIL, `dist/tui.js` no existe.

- [ ] **Step 3: Build**

Run: `npx esbuild src/tui/index.ts --bundle --format=esm --platform=node --outfile=dist/tui.js --jsx=automatic --jsx-import-source=@opentui/solid --external:@opentui/core --external:@opentui/solid --external:solid-js` y `npm run build` para `dist/index.js`.

- [ ] **Step 4: Run shape test and full test suite**

Run: `node --experimental-strip-types --test test/tui-shape.mjs && node --experimental-strip-types --test test/*.mjs`
Expected: PASS, shape + 11 tests existentes + 3 nuevos.

- [ ] **Step 5: No commit**

Dejar cambios en el árbol. No publicar ni instalar.
