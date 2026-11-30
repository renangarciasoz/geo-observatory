"use client";

import { Callout, Tag } from "@/components/cards";
import { AGENT_FETCHERS } from "@/lib/a11y/summary";
import type { A11yReport, A11yResult, AgentsSubgroup } from "@/lib/a11y/types";
import { BASIS_LABEL, RENDER_COMMAND, RuleCard, TreePreview } from "./PeopleTab";

const GROUPS: { id: AgentsSubgroup; title: string; lede: string }[] = [
  { id: "read", title: "Read", lede: "Can an agent that fetches without a browser get the content? Reused from the GEO blockers, plus the agent fetchers' user-agents." },
  { id: "act", title: "Act", lede: "Can an agent that works from the accessibility tree find and operate the controls? The rules are WCAG and ARIA; whether they change agent success is not proven." },
  { id: "declare", title: "Declare", lede: "Does the site tell agents what it can do? Every one of these is a draft, a proposal or a convention. None is required, none is proven." },
];

/** The in-browser agents and where each vendor says how it reaches a page (docs/accessibility.md), shown next to the robots.txt rule. */
const IN_BROWSER_SOURCES = [
  { label: "Claude in Chrome runs in the person's own browser and reads the accessibility tree", url: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-tool" },
  { label: "Perplexity Comet sends a stock browser user-agent with no identifier", url: "https://docs.perplexity.ai/docs/resources/perplexity-crawlers" },
  { label: "OpenAI's cloud browser sends a browser user-agent and signs its requests", url: "https://help.openai.com/en/articles/11845367-chatgpt-works-cloud-browser-allowlisting" },
];

function Group({ id, title, lede, rules }: { id: AgentsSubgroup; title: string; lede: string; rules: A11yResult[] }) {
  const pass = rules.filter((r) => r.status === "pass").length;
  return (
    <section aria-labelledby={`agents-${id}`}>
      <h3 id={`agents-${id}`} className="text-lg">
        {title}{" "}
        <span className="font-mono text-sm font-normal text-muted">
          {pass} of {rules.length}
        </span>
      </h3>
      <p className="mt-1 text-sm text-muted">{lede}</p>
      {id === "read" && (
        <div className="mt-3">
          <Callout variant="neutral" title="In-browser agents do not read robots.txt the same way">
            The robots.txt rule below evaluates the fetchers that identify themselves ({AGENT_FETCHERS.join(", ")}). Agents that run inside a browser send a browser user-agent, so a robots.txt rule does not reach them; a bot wall does.
            <ul className="mt-2 space-y-0.5 text-xs">
              {IN_BROWSER_SOURCES.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-text">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </Callout>
        </div>
      )}
      <ul className="mt-3 space-y-3">
        {rules.map((r) => (
          <li key={r.id}>
            <RuleCard r={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The Agents tab (ADR 0024): the tree first, then Read, Act and Declare with the tally and its label. */
export function AgentsTab({ report }: { report: A11yReport }) {
  const agents = report.agents;
  if (!agents) {
    return (
      <Callout variant="neutral" title="No agent checks on this result">
        This result was saved before the agent checks existed. Run the check again.
      </Callout>
    );
  }
  return (
    <div className="space-y-8" data-agents>
      <section aria-labelledby="agents-title">
        <h2 id="agents-title" className="scroll-mt-24 text-xl">
          Agents <span className="font-mono text-sm font-normal text-muted">{agents.line}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          {agents.label} The Agents category of the score, with small editorial weights for what is not proven. Act results are <Tag>{BASIS_LABEL[agents.basis]}</Tag>; for the computed tree and the browser rules run{" "}
          <code className="font-mono text-xs">{RENDER_COMMAND}</code>.
        </p>
      </section>

      <TreePreview report={report} />

      {GROUPS.map((g) => (
        <Group key={g.id} id={g.id} title={g.title} lede={g.lede} rules={agents[g.id]} />
      ))}
    </div>
  );
}
