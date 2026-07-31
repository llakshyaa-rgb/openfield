// Sign in with your existing coding agent. Instead of an API key, openfield can
// drive the Director through the `claude` (Claude Code) or `codex` CLI you're
// already logged into — no OpenRouter key needed. Same idea as the Agent Client
// Protocol: reuse an authenticated local agent as the LLM.
//
// Env: OPENFIELD_LLM_BACKEND = "openrouter" (default) | "claude" | "codex"
//      OPENFIELD_AGENT_CMD   = override the command template (advanced)

import { spawn, spawnSync } from "node:child_process";
import type { ChatMessage } from "./llm.js";

export type Backend = "openrouter" | "claude" | "codex";

export function activeBackend(): Backend {
  const b = (process.env.OPENFIELD_LLM_BACKEND || "").toLowerCase();
  return b === "claude" || b === "codex" ? (b as Backend) : "openrouter";
}

const WIN = process.platform === "win32";

/** Is the given agent CLI installed and on PATH? */
export function cliAvailable(backend: Backend): boolean {
  if (backend === "openrouter") return false;
  const bin = backend === "claude" ? "claude" : "codex";
  try {
    const probe = WIN
      ? spawnSync("where", [bin], { encoding: "utf8" })
      : spawnSync("which", [bin], { encoding: "utf8" });
    return probe.status === 0 && !!probe.stdout.trim();
  } catch {
    return false;
  }
}

/** Flatten the chat messages into a single prompt for a headless agent run. */
function flatten(messages: ChatMessage[]): string {
  return messages
    .map((m) => (m.role === "system" ? `[SYSTEM]\n${m.content}` : m.role === "user" ? `[USER]\n${m.content}` : `[ASSISTANT]\n${m.content}`))
    .join("\n\n");
}

function argsFor(backend: Backend): { cmd: string; args: string[] } {
  if (process.env.OPENFIELD_AGENT_CMD) {
    const parts = process.env.OPENFIELD_AGENT_CMD.split(" ");
    return { cmd: parts[0], args: parts.slice(1) };
  }
  // headless, non-interactive, read the prompt from stdin, print the reply
  if (backend === "claude") return { cmd: "claude", args: ["-p", "--output-format", "text"] };
  return { cmd: "codex", args: ["exec", "-"] }; // codex exec reads stdin
}

/** Run one completion through the local agent CLI (stdin prompt → stdout reply). */
export function chatViaCLI(messages: ChatMessage[]): Promise<string> {
  const backend = activeBackend();
  const { cmd, args } = argsFor(backend);
  const prompt = flatten(messages);
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { shell: WIN, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("error", (e) => reject(new Error(`${cmd} failed to start: ${e.message}. Is ${backend === "claude" ? "Claude Code" : "Codex"} installed and signed in?`)));
    child.on("close", (code) => {
      if (code !== 0 && !out.trim()) return reject(new Error(`${cmd} exited ${code}: ${err.slice(-300)}`));
      resolve(out.trim());
    });
    child.stdin.write(prompt);
    child.stdin.end();
  });
}
