// Arm B: GPT-6.2 Sol through the Responses API (design, section 4). The
// driver's operations are exposed as function tools (read_page, find, click,
// type, form_input, scroll, navigate, get_page_text) plus report_result, in
// the manual loop OpenAI's computer use guide documents (checked 2026-11-30):
// function_call items answered with function_call_output items, the full
// conversation re-sent each turn, store: false. The SDK's BrowserToolset
// runner was not used because its Node reference was not read; the function
// tools carry the same operations.
import { assertNotStopped } from "../lib/kill.mjs";
import { addUsage, normalizeUsage } from "../lib/spend.mjs";
import { BROWSER_FUNCTIONS, openaiFunction, REPORT_RESULT, runDriverTool, systemPrompt } from "../lib/tools.mjs";

const EMPTY = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };

export async function runOpenAI({ model, task, driver, budget, onTurn = async () => {}, client = null }) {
  if (!client) {
    // The SDK reads OPENAI_API_KEY from the environment; the key is never passed around.
    const { default: OpenAI } = await import("openai");
    client = new OpenAI();
  }
  const tools = [...BROWSER_FUNCTIONS, REPORT_RESULT].map(openaiFunction);
  let input = [{ role: "user", content: task.instruction }];
  let usage = EMPTY;
  let report = null;
  let turns = 0;
  let modelSeen = model;
  const started = Date.now();

  while (turns < budget.turns) {
    assertNotStopped();
    if (Date.now() - started > budget.wallMs) return { report, usage, turns, ended: "budget_time", modelSeen };
    const response = await client.responses.create({ model, instructions: systemPrompt(task), tools, input, store: false, reasoning: { effort: "medium" } });
    turns += 1;
    modelSeen = response.model ?? model;
    usage = addUsage(usage, normalizeUsage("openai", response.usage));
    const cap = await onTurn(usage);
    if (cap) return { report, usage, turns, ended: `cap_${cap}`, modelSeen };
    if (response.status !== "completed") return { report, usage, turns, ended: `status_${response.status}`, modelSeen };

    const calls = response.output.filter((item) => item.type === "function_call");
    input = [...input, ...response.output];
    if (!calls.length) return { report, usage, turns, ended: "end_turn", modelSeen };

    for (const call of calls) {
      let args = {};
      try {
        args = JSON.parse(call.arguments || "{}");
      } catch {
        args = {};
      }
      let output;
      if (call.name === "report_result") {
        report = { url: String(args.url ?? ""), value: String(args.value ?? ""), done: Boolean(args.done), reason: args.reason ? String(args.reason) : "" };
        output = "Recorded.";
      } else {
        try {
          assertNotStopped();
          output = await runDriverTool(driver, call.name, args);
        } catch (err) {
          if (err.code === "stopped") throw err;
          output = err.message.startsWith("Error:") ? err.message : `Error: ${err.message}`;
        }
      }
      input.push({ type: "function_call_output", call_id: call.call_id, output: String(output) });
    }
    if (report) return { report, usage, turns, ended: "reported", modelSeen };
    if (driver?.hardStops?.length) return { report, usage, turns, ended: "hard_stop", modelSeen };
  }
  return { report, usage, turns, ended: "budget_turns", modelSeen };
}
