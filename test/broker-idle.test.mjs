// Verifica que idleTimeoutMs llega al broker: el MCP debe dormir tras ese tiempo.
import { copyFileSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { execSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const dir = mkdtempSync(path.join(tmpdir(), "lazy-idle-"))
// Un nombre único por ejecución: ps no distingue dos copias del mock.
const mock = path.join(dir, `mock-${process.pid}.cjs`)
copyFileSync(path.join(here, "mock-mcp.cjs"), mock)

const assert = (cond, message) => {
  if (!cond) throw new Error("FAIL: " + message)
  console.log("OK  " + message)
}

const { BrokerMcpClient, ensureBroker } = await import("../src/broker-client.ts")
await ensureBroker()

const client = new BrokerMcpClient(
  "idle-stub",
  { type: "local", command: [process.execPath, mock], environment: {}, cwd: undefined },
  4,
  16,
  1000,
)
await client.initialize()
await client.callTool("echo", { text: "hola" })
client.close()

const alive = () => {
  try {
    return execSync("ps -A -o args", { encoding: "utf8" }).includes(mock)
  } catch {
    return false
  }
}

// Sin assert intermedio: con 1s de idle el proceso puede morir antes de mirarlo.
await new Promise((resolve) => setTimeout(resolve, 3000))
assert(!alive(), "broker: el MCP duerme tras el idleTimeoutMs configurado")

console.log("BROKER IDLE OK")
