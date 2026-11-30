// The model arms against fake clients: the loop's contract with each API,
// the report capture, the usage sum, the cap stop and the batch halt rule.
// No request leaves the process.
import assert from "node:assert/strict";
import { test } from "node:test";
import { runClaude } from "../arms/claude.mjs";
import { runOpenAI } from "../arms/openai.mjs";

const task = { family: "T1", instruction: "Find the catalogue.", site: { host: "example.org" }, start: "https://example.org/" };
const budget = { turns: 20, wallMs: 60_000 };

function fakeDriver() {
  const calls = [];
  return {
    calls,
    hardStops: [],
    state: () => ({ url: "https://example.org/catalogue", title: "Catalogue" }),
    navigate: async (url) => (calls.push(["navigate", url]), { text: `Navigated to ${url}` }),
    readPage: async (f) => (calls.push(["read_page", f]), 'link "Catalogue" [ref_1]'),
    click: async (ref) => {
      calls.push(["click", ref]);
      if (ref === "ref_9") throw new Error("Error: ref_9 is stale or not found on the current page.");
      return `Clicked ${ref}.`;
    },
    find: async () => "",
    getPageText: async () => "",
    type: async () => "",
    key: async () => "",
    formInput: async () => "",
    scroll: async () => "",
    scrollTo: async () => "",
    screenshot: async () => "",
    wait: async () => "",
  };
}

test("Claude arm: member calls run in order, results echo toolset_name, a failure halts the batch, report_result ends the run", async () => {
  const requests = [];
  const responses = [
    {
      model: "claude-sonnet-5-5-20261101",
      stop_reason: "tool_use",
      usage: { input_tokens: 7000, output_tokens: 200, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      content: [
        { type: "tool_use", id: "t1", name: "navigate", toolset_name: "browser", input: { url: "https://example.org/" } },
        { type: "tool_use", id: "t2", name: "left_click", toolset_name: "browser", input: { target: { type: "ref", ref: "ref_9" } } },
        { type: "tool_use", id: "t3", name: "read_page", toolset_name: "browser", input: {} },
      ],
    },
    {
      model: "claude-sonnet-5-5-20261101",
      stop_reason: "tool_use",
      usage: { input_tokens: 500, output_tokens: 100, cache_creation_input_tokens: 7000, cache_read_input_tokens: 0 },
      content: [{ type: "tool_use", id: "t4", name: "report_result", input: { url: "https://example.org/catalogue", value: "Catalogue", done: true } }],
    },
  ];
  const client = { messages: { create: async (req) => (requests.push(req), responses.shift()) } };
  const driver = fakeDriver();
  const out = await runClaude({ model: "claude-sonnet-5-5", task, driver, budget, client });
  assert.deepEqual(out.report, { url: "https://example.org/catalogue", value: "Catalogue", done: true, reason: "" });
  assert.equal(out.ended, "reported");
  assert.equal(out.turns, 2);
  assert.equal(out.modelSeen, "claude-sonnet-5-5-20261101");
  assert.deepEqual(out.usage, { input: 7500, output: 300, cacheWrite: 7000, cacheRead: 0 });
  // The request shape: the toolset entry with no name, the custom tool, adaptive thinking at medium effort.
  const first = requests[0];
  assert.equal(first.tools[0].type, "browser_toolset_20260801");
  assert.equal(first.tools[0].name, undefined);
  assert.equal(first.tools[1].name, "report_result");
  assert.deepEqual(first.thinking, { type: "adaptive" });
  assert.deepEqual(first.output_config, { effort: "medium" });
  // The results sent back: one per call, toolset_name echoed, the failed click an error, the read_page after it not executed.
  const results = requests[1].messages[2].content;
  assert.equal(results.length, 3);
  assert.ok(results.every((r) => r.toolset_name === "browser" && r.type === "tool_result"));
  assert.equal(results[0].content[1].type, "browser_state");
  assert.equal(results[0].content[1].tabs[0].active, true);
  assert.equal(results[1].is_error, true);
  assert.match(results[1].content, /^Error:/);
  assert.equal(results[2].is_error, true);
  assert.match(results[2].content, /Not executed/);
  assert.deepEqual(
    driver.calls.map((c) => c[0]),
    ["navigate", "click"],
    "read_page never ran after the failure",
  );
});

test("Claude arm: a cap reached after a turn ends the run with cap_<name>", async () => {
  const client = { messages: { create: async () => ({ stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 1 }, content: [{ type: "tool_use", id: "x", name: "read_page", toolset_name: "browser", input: {} }] }) } };
  const out = await runClaude({ model: "claude-sonnet-5-5", task, driver: fakeDriver(), budget, client, onTurn: async () => "run" });
  assert.equal(out.ended, "cap_run");
  assert.equal(out.turns, 1);
});

test("Claude arm: the turn budget ends a run that never reports", async () => {
  const client = { messages: { create: async () => ({ stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 1 }, content: [{ type: "tool_use", id: "x", name: "read_page", toolset_name: "browser", input: {} }] }) } };
  const out = await runClaude({ model: "claude-sonnet-5-5", task, driver: fakeDriver(), budget: { turns: 3, wallMs: 60_000 }, client });
  assert.equal(out.ended, "budget_turns");
  assert.equal(out.turns, 3);
});

test("Claude arm F: the fetch tool answers, no toolset is declared", async () => {
  const requests = [];
  const responses = [
    { stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 1 }, content: [{ type: "tool_use", id: "f1", name: "fetch", input: { url: "https://example.org/" } }] },
    { stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 1 }, content: [{ type: "tool_use", id: "r1", name: "report_result", input: { url: "https://example.org/", value: "Home", done: true } }] },
  ];
  const client = { messages: { create: async (req) => (requests.push(req), responses.shift()) } };
  const out = await runClaude({ model: "claude-sonnet-5-5", task, driver: null, fetchTool: async (url) => `tree of ${url}`, budget, client });
  assert.equal(out.report.value, "Home");
  assert.deepEqual(
    requests[0].tools.map((t) => t.name),
    ["fetch", "report_result"],
  );
  assert.equal(requests[1].messages[2].content[0].content, "tree of https://example.org/");
  assert.equal(requests[1].messages[2].content[0].toolset_name, undefined);
});

test("OpenAI arm: function calls are answered with function_call_output items and the report ends the run", async () => {
  const requests = [];
  const responses = [
    {
      status: "completed",
      model: "gpt-6.2-sol-2026-10",
      usage: { input_tokens: 3000, output_tokens: 50, input_tokens_details: { cached_tokens: 1000 } },
      output: [
        { type: "function_call", call_id: "c1", name: "navigate", arguments: JSON.stringify({ url: "https://example.org/" }) },
        { type: "function_call", call_id: "c2", name: "read_page", arguments: JSON.stringify({ filter: "interactive" }) },
      ],
    },
    {
      status: "completed",
      model: "gpt-6.2-sol-2026-10",
      usage: { input_tokens: 100, output_tokens: 20, input_tokens_details: { cached_tokens: 0 } },
      output: [{ type: "function_call", call_id: "c3", name: "report_result", arguments: JSON.stringify({ url: "https://example.org/catalogue", value: "Catalogue", done: true, reason: null }) }],
    },
  ];
  const client = { responses: { create: async (req) => (requests.push(req), responses.shift()) } };
  const driver = fakeDriver();
  const out = await runOpenAI({ model: "gpt-6.2-sol", task, driver, budget, client });
  assert.equal(out.report.value, "Catalogue");
  assert.equal(out.modelSeen, "gpt-6.2-sol-2026-10");
  assert.deepEqual(out.usage, { input: 2100, output: 70, cacheWrite: 0, cacheRead: 1000 });
  assert.equal(requests[0].store, false);
  assert.ok(requests[0].tools.every((t) => t.type === "function" && t.strict === true && t.parameters.additionalProperties === false));
  const outputs = requests[1].input.filter((i) => i.type === "function_call_output");
  assert.deepEqual(
    outputs.map((o) => o.call_id),
    ["c1", "c2"],
  );
  assert.equal(outputs[1].output, 'link "Catalogue" [ref_1]');
});
