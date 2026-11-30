import type { Metadata } from "next";
import Link from "next/link";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, PageTitle } from "@/components/layout/Container";
import { breadcrumbs, person, webPage } from "@/lib/jsonld";
import { AUTHOR, DATA_LICENSE_URL, DATA_URL, pageMetadata, PAPER_URL, REPO_URL } from "@/lib/siteMeta";

export const metadata: Metadata = pageMetadata({
  title: "Who makes geo-observatory, and where does the data come from?",
  description: "Renan Garcia makes geo-observatory. The data is GEO Citation Lab's public dataset of AI citations, CC BY 4.0, published here as aggregates only. Nothing you check is stored.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <Container width="content" className="py-8 sm:py-12">
      <JsonLdScript docs={[{ "@context": "https://schema.org", ...person() }, webPage("About", "/about"), breadcrumbs([{ name: "Home", path: "/" }, { name: "About" }])]} />
      <PageTitle
        eyebrow={
          <Link href="/" className="hover:text-text">
            Home
          </Link>
        }
        title="About"
        lede="A small public tool that grew out of a class project."
      />
      <div className="space-y-10 text-base leading-7">
        <section className="space-y-3" id="author">
          <h2 className="text-2xl font-semibold tracking-tight">Who made it</h2>
          <p>
            {AUTHOR.name}. The analysis started as a UCLA Data Visualization class project: exploratory data analysis in R on a public dataset of AI citations. The site, the checker and the plan to
            keep collecting data came after. Every post on this site is written and maintained by the same person, and every number in them is read from the published data files, never typed.
          </p>
          <p>
            Everything is in the open at{" "}
            <a href={REPO_URL} className="underline underline-offset-2">
              github.com/renangarciasoz/geo-observatory
            </a>
            : the R analysis, the Quarto report, this site, the decision records and the backlog.{" "}
            <a href={AUTHOR.sameAs[0]} className="underline underline-offset-2">
              GitHub profile
            </a>
            .
          </p>
        </section>

        <section className="space-y-3" id="data">
          <h2 className="text-2xl font-semibold tracking-tight">Data and attribution</h2>
          <p>
            Data: GEO Citation Lab contributors, &ldquo;GEO Citation Lab&rdquo;,{" "}
            <a href={DATA_URL} className="underline underline-offset-2">
              github.com/yaojingang/GEOLab
            </a>
            , licensed under{" "}
            <a href={DATA_LICENSE_URL} className="underline underline-offset-2">
              CC BY 4.0
            </a>
            . Cleaned, joined and aggregated for geo-observatory. The paper is &ldquo;From Citation Selection to Citation Absorption&rdquo; (
            <a href={PAPER_URL} className="underline underline-offset-2">
              arXiv:2604.25707
            </a>
            ).
          </p>
          <p>
            This site publishes only aggregates: medians, quartiles, rates and model coefficients. No rows, no cited URLs, no page text from the dataset. The aggregates are themselves CC BY 4.0;
            the{" "}
            <Link href="/methodology#data" className="underline underline-offset-2">
              methodology page
            </Link>{" "}
            lists the files.
          </p>
        </section>

        <section className="space-y-3" id="privacy">
          <h2 className="text-2xl font-semibold tracking-tight">Privacy</h2>
          <p>
            The checker fetches the page you submit, measures it in memory and returns numbers. It does not store the page, its text or the URL. A site run is saved in your browser only. There is
            a rate limit per network to keep the crawler polite.
          </p>
        </section>

        <section className="space-y-3" id="next">
          <h2 className="text-2xl font-semibold tracking-tight">What&apos;s next</h2>
          <p>
            A weekly collector that sends a fixed set of questions to the AI engines and records which pages they cite, a page that shows what changed each week, and open monthly snapshots. The{" "}
            <a href={`${REPO_URL}/blob/main/docs/BACKLOG.md`} className="underline underline-offset-2">
              backlog
            </a>{" "}
            has the details.
          </p>
          <p>
            <Link href="/methodology" className="underline underline-offset-2">
              Methodology
            </Link>
          </p>
        </section>
      </div>
    </Container>
  );
}
