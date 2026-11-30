// Arms A, C and F: Claude through the Messages API (design, section 4).
// A and C declare the browser use toolset (`browser_toolset_20260801`) and
// run its member calls against our driver; F gets two plain tools, fetch and
// report_result. The loop follows Anthropic's browser use documentation
// (checked 2026-11-30): run every member call of a turn in order, answer each
// with a tool_result echoing toolset_name "browser", halt the rest of a batch
// after the first failure, and return an error result for any member this
// executor does not implement.
import { assertNotStopped } from "../lib/kill.mjs";
import { addUsage, normalizeUsage } from "../lib/spend.mjs";
import { FETCH_TOOL, REPORT_RESULT, runDriverTool, systemPrompt } from "../lib/tools.mjs";

/** Members this executor does not run: tabs, files, scripting, low-level pointer control. */
const DISABLED_MEMBERS = ["new_tab", "list_tabs", "switch_tab", "close_tab", "left_mouse_down", "left_mouse_up", "hold_key", "left_click_drag", "mouse_move", "zoom"];

const EMPTY = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };

function browserState(driver) {
  const s = driver.state();
  return { type: "browser_state", tabs: [{ tab_id: "tab-1", title: (s.title || "").slice(0, 4000).replace(/[\r\n]+/g, " "), url: s.url.slice(0, 4000), active: true }] };
}

/** One member call against the driver; returns the result content blocks. */
async function runMember(driver, name, input) {
  switch (name) {
    case "navigate": {
      const r = await driver.navigate(input.url);
      return [{ type: "text", text: r.text }, browserState(driver)];
    }
    case "screenshot":
      return [{ type: "image", source: { type: "base64", media_type: "image/png", data: await driver.screenshot() } }];
    case "left_click": {
      const text = await driver.click(input.target?.ref);
      return [{ type: "text", text }, browserState(driver)];
    }
    case "read_page":
      return [{ type: "text", text: await driver.readPage(input.filter) }];
    case "find":
      return [{ type: "text", text: await driver.find(input.query ?? "") }];
    case "get_page_text":
      return [{ type: "text", text: await driver.getPageText() }];
    case "type":
      return [{ type: "text", text: await driver.type(input.text ?? "") }];
    case "key":
      return [{ type: "text", text: await driver.key(input.text ?? "") }];
    case "form_input":
      return [{ type: "text", text: await driver.formInput(input.target?.ref, input.value) }];
    case "scroll":
      return [{ type: "text", text: await driver.scroll(input.scroll_direction, input.scroll_amount) }];
    case "scroll_to":
      return [{ type: "text", text: await driver.scrollTo(input.target?.ref) }];
    case "hover":
    case "right_click":
    case "middle_click":
    case "double_click":
    case "triple_click":
      return [{ type: "text", text: await driver.click(input.target?.ref) }];
    case "wait":
      return [{ type: "text", text: await driver.wait(input.duration ?? 1) }];
    default:
      throw new Error(`Error: ${name} is not enabled in this environment.`);
  }
}

/**
 * Runs one task. `fetchTool` is the arm F tool (url -> text); when given, the
 * browser toolset is not declared. Returns the report, the usage, the turns
 * and why the loop ended.
 */
export async function runClaude({ model, task, driver, fetchTool = null, budget, onTurn = async () => {}, client = null }) {
  if (!client) {
    // The SDK reads ANTHROPIC_API_KEY from the environment; the key is never passed around.
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    client = new Anthropic();
  }
  const tools = fetchTool
    ? [{ name: FETCH_TOOL.name, description: FETCH_TOOL.description, input_schema: FETCH_TOOL.input_schema }, REPORT_RESULT]
    : [{ type: "browser_toolset_20260801", configs: Object.fromEntries(DISABLED_MEMBERS.map((m) => [m, { enabled: false }])) }, REPORT_RESULT];
  const messages = [{ role: "user", content: task.instruction }];
  let usage = EMPTY;
  let report = null;
  let turns = 0;
  let modelSeen = model;
  const started = Date.now();

  while (turns < budget.turns) {
    assertNotStopped();
    if (Date.now() - started > budget.wallMs) return { report, usage, turns, ended: "budget_time", modelSeen };
    const response = await client.messages.create({
      model,
      max_tokens: 4096,
      system: systemPrompt(task),
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      tools,
      messages,
    });
    turns += 1;
    modelSeen = response.model ?? model;
    usage = addUsage(usage, normalizeUsage("anthropic", response.usage));
    const cap = await onTurn(usage);
    if (cap) return { report, usage, turns, ended: `cap_${cap}`, modelSeen };

    messages.push({ role: "assistant", content: response.content });
    const calls = response.content.filter((b) => b.type === "tool_use");
    if (response.stop_reason === "pause_turn") continue;
    if (!calls.length) return { report, usage, turns, ended: "end_turn", modelSeen };

    const results = [];
    let failed = false;
    for (const call of calls) {
      const isMember = call.toolset_name === "browser";
      const result = { type: "tool_result", tool_use_id: call.id, ...(isMember ? { toolset_name: "browser" } : {}) };
      if (call.name === "report_result" && !isMember) {
        report = { url: String(call.input.url ?? ""), value: String(call.input.value ?? ""), done: Boolean(call.input.done), reason: call.input.reason ? String(call.input.reason) : "" };
        result.content = "Recorded.";
        results.push(result);
        continue;
      }
      if (failed) {
        result.content = "Not executed: an earlier action in this turn failed.";
        result.is_error = true;
        results.push(result);
        continue;
      }
      try {
        assertNotStopped();
        if (fetchTool && call.name === "fetch" && !isMember) result.content = await fetchTool(String(call.input.url ?? ""));
        else if (isMember) result.content = await runMember(driver, call.name, call.input ?? {});
        else result.content = await runDriverTool(driver, call.name, call.input ?? {});
      } catch (err) {
        if (err.code === "stopped") throw err;
        result.content = err.message.startsWith("Error:") ? err.message : `Error: ${err.message}`;
        result.is_error = true;
        failed = true;
      }
      results.push(result);
    }
    messages.push({ role: "user", content: results });
    if (report) return { report, usage, turns, ended: "reported", modelSeen };
    if (driver?.hardStops?.length) return { report, usage, turns, ended: "hard_stop", modelSeen };
  }
  return { report, usage, turns, ended: "budget_turns", modelSeen };
}
