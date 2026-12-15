import { Plugin } from "@opencode/plugin";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

// The repository around the location OpenCode loaded this plugin for. A
// session may start in a subdirectory, and a worktree has its own top.
function repositoryTop(directory: string): string | undefined {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

// What a hook printed, on standard output or standard error, without the
// blank lines around it.
function output(result: { stdout?: string; stderr?: string }): string {
  return [result.stdout ?? "", result.stderr ?? ""]
    .map((text) => text.trim())
    .filter((text) => text.length > 0)
    .join("\n");
}

export default Plugin.define({
  id: "starling",
  async setup(ctx) {
    const root = repositoryTop(ctx.location.directory);
    if (!root) return;

    const activation = `${root}/.starling/bin/activate-hooks`;
    const guard = `${root}/.starling/bin/deny-hook-bypass`;

    // Claude Code and Antigravity CLI run activate-hooks at the start of a
    // session and show its output to the model. OpenCode has no session
    // start hook whose output reaches the model, so the note is kept and
    // added to the instructions. OpenCode builds them afresh for every
    // model request, so the note is added every time, not once.
    if (existsSync(activation)) {
      const note = output(
        spawnSync("sh", [activation], { cwd: root, encoding: "utf8" }),
      );
      if (note) {
        await ctx.session.hook("context", (event) => {
          event.system.push({ type: "text", text: note });
        });
      }
    }

    // OpenCode reads neither .claude/settings.json nor .agents/hooks.json.
    // The shell hook runs after this one, and not at all for a command
    // blocked here, so the guard belongs on the tool hook. The guard reads
    // Claude Code's hook input: the command under tool_input.command.
    if (!existsSync(guard)) return;
    await ctx.tool.hook("execute.before", (event) => {
      if (event.tool !== "shell") return;
      const command = (event.input as { command?: unknown }).command;
      if (typeof command !== "string") return;

      const result = spawnSync("sh", [guard], {
        cwd: root,
        input: JSON.stringify({ tool_input: { command } }),
        encoding: "utf8",
      });
      if (result.status === 2) {
        throw new Error(output(result) || "Starling blocked this command.");
      }
    });
  },
});
