import type { Metadata } from "next";
import { ActionCard, Callout, Card, CardBody, CardEyebrow, CardFooter, CardTitle, ChartCard, InfoCard, IssueCard, PostCard, StatCard, Tag } from "@/components/cards";
import { FindingSpot, PageTypeSpot } from "@/components/illustrations";
import { Container, PageTitle } from "@/components/layout/Container";
import { RangeBar, RangeLegend } from "@/components/results/RangeBar";
import { Chip } from "@/components/ui";
import { buildActions } from "@/lib/actions";
import { httpIssue } from "@/lib/blockers";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

const COLORS = ["bg", "surface", "surface-2", "border", "text", "muted", "accent", "accent-strong", "accent-soft", "on-accent", "ok", "warn", "chatgpt", "google", "perplexity"];

const sampleAction = buildActions(
  { word_count: 80, formats: { numbers: true, definition: false, howto: true, comparison: true, qa_format: true } },
  {
    length_band: "<100",
    industry: "all",
    n_top: 157,
    n_rest: 3362,
    word_count: { p25: 14, p50: 28, p75: 50 },
    formats: { numbers: 0.83, definition: 0.75, howto: 0.39, comparison: 0.34, qa_format: 0.05 },
    next_band: { length_band: "100-500", word_count: { p25: 150, p50: 260, p75: 400 }, n_top: 174 },
  },
);

const sampleIssue = httpIssue(404, [{ url: "http://example.com/a", status: 301 }], "https://example.com/a");
const passedIssue = httpIssue(200, [], "https://example.com/a");

function Swatches() {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {COLORS.map((name) => (
        <li key={name} className="rounded-xl border border-border p-2 text-xs">
          <div className="h-10 rounded-lg border border-border" style={{ background: `var(--${name})` }} />
          <p className="mt-1 font-mono">--{name}</p>
        </li>
      ))}
    </ul>
  );
}

function Specimen() {
  return (
    <div className="space-y-10 rounded-[var(--card-radius)] border border-border bg-bg p-4 text-text sm:p-6">
      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">Colour tokens</h3>
        <Swatches />
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">Type</h3>
        <p className="display text-4xl">Display, Fraunces 36</p>
        <p className="display text-2xl">Heading, Fraunces 24</p>
        <p className="text-base">Body, Geist 16. The quick brown fox jumps over the lazy dog.</p>
        <p className="text-sm text-muted">Small muted, Geist 14.</p>
        <p className="font-mono text-sm tabular">Mono tabular 1,234.56 · 0.25 vs 0.02</p>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">Chips and tags</h3>
        <div className="flex flex-wrap gap-2">
          <Chip href="#">Chip link</Chip>
          <Tag>tag</Tag>
          <Tag tone="accent">+2.4 points</Tag>
          <Tag tone="ok">Fixed</Tag>
          <Tag tone="warn">New since last check</Tag>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">Base card anatomy</h3>
        <Card>
          <CardEyebrow>Eyebrow</CardEyebrow>
          <CardTitle>Title</CardTitle>
          <CardBody>Body text, muted, one or two sentences.</CardBody>
          <CardFooter>Footer or meta</CardFooter>
        </Card>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">StatCard</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Sources per answer, ChatGPT" value="7.4" n="594 answers" color="#10a37f" source="platform_summary.json" />
          <StatCard label="Median influence percentile, 5k+ words" value="75" unit="th" n="964 pages" delta="+6 vs 1k to 2k" />
          <StatCard label="Q&A format, effect at fixed length" value="+0.9" unit="points, p = 0.29" n="not significant" />
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">PostCard</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <PostCard href="#" title="Longer pages carry more weight, up to a point" takeaway="Influence rises with length on every platform. Gains flatten after about 2,000 words." tags={["length", "structure"]} readingTime="6 min read" art={<FindingSpot slug="length" />} eyebrow="How long should a page be?" />
          <PostCard href="#" title="A focused page from a small site holds its own" takeaway="Three kinds of cited pages." tags={["page types"]} readingTime="5 min read" art={<PageTypeSpot type="Focused, smaller sites" className="h-14 w-auto" />} />
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-text">
          {["platforms", "seo", "length", "formats", "page-types", "question-types", "domain-types", "industries", "structure", "unreadable", "top-source", "model"].map((s) => (
            <FindingSpot key={s} slug={s} className="h-12 w-auto" />
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">ActionCard and IssueCard</h3>
        <ol className="space-y-3">
          {sampleAction.map((a, i) => (
            <ActionCard key={a.id} action={a} index={i} status={i === 0 ? "improved" : null} />
          ))}
        </ol>
        <div className="mt-3 space-y-3">
          <IssueCard issue={sampleIssue} status="new" />
          <IssueCard issue={passedIssue} />
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">InfoCard and Callout variants</h3>
        <ol className="grid gap-3 sm:grid-cols-3">
          <InfoCard eyebrow="01" title="Fetch">
            Like a plain crawler, 10 second limit.
          </InfoCard>
          <InfoCard eyebrow="02" title="Check">
            Seven blocker rules with evidence.
          </InfoCard>
          <InfoCard eyebrow="03" title="Compare">
            Against top sources of the same length.
          </InfoCard>
        </ol>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Callout variant="neutral" title="Neutral">
            Plain framed text.
          </Callout>
          <Callout variant="caveat">Influence is based on text overlap, so longer pages have more text to match.</Callout>
          <Callout variant="outside">A claim from outside this dataset, with a link and an access date.</Callout>
          <Callout variant="not-proven">Something the dataset did not measure.</Callout>
          <Callout variant="warn">Under 100 words. Some metrics aren&apos;t computed for pages this short.</Callout>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-wide text-muted">ChartCard and range bars</h3>
        <ChartCard title="A chart title that states the finding" subtitle="Subtitle with the measure and the unit" takeaway="One sentence a reader takes away, in the figcaption." ariaLabel="Example chart" table={{ columns: ["a", "b"], rows: [[1, 2]] }}>
          <div className="space-y-3">
            <RangeLegend />
            <RangeBar label="Words" value={1340} top={{ p25: 1187, p50: 1439, p75: 1722 }} format="int" previous={900} />
            <RangeBar label="Title matches the question" value={0.4} top={{ p25: 0, p50: 0.14, p75: 0.29 }} format="ratio" />
          </div>
        </ChartCard>
      </section>
    </div>
  );
}

export default function DesignPage() {
  return (
    <Container className="py-8 sm:py-12">
      <PageTitle title="Design system" lede="Every token, type style and card, in both themes. Not linked from the site." />
      <div className="grid gap-8 xl:grid-cols-2">
        <div className="theme-light">
          <p className="mb-2 text-sm text-muted">Light</p>
          <Specimen />
        </div>
        <div className="theme-dark">
          <p className="mb-2 text-sm text-muted">Dark</p>
          <Specimen />
        </div>
      </div>
    </Container>
  );
}
