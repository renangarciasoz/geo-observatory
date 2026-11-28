import type { Metadata } from "next";
import Link from "next/link";
import { DATA_URL, REPO_URL } from "@/components/SiteFooter";
import { Container, PageTitle } from "@/components/layout/Container";

export const metadata: Metadata = {
  title: "About",
  description: "Who made geo-observatory, where the data comes from, and how to reuse it.",
};

export default function AboutPage() {
  return (
    <Container width="content" className="py-8 sm:py-12">
      <PageTitle title="About" lede="A small public tool that grew out of a class project." />
      <div className="space-y-10 text-base leading-7">
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Who made it</h2>
          <p>
            Renan Garcia. The analysis started as a UCLA Data Visualization class project: exploratory data analysis in R on a public dataset of AI citations. The site, the checker and the plan to keep collecting data came after.
          </p>
          <p>
            Everything is in the open at{" "}
            <a href={REPO_URL} className="underline underline-offset-2">
              github.com/renangarciasoz/geo-observatory
            </a>
            : the R analysis, the Quarto report, this site, the decision records and the backlog.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Data and attribution</h2>
          <p>
            Data: GEO Citation Lab contributors, &ldquo;GEO Citation Lab&rdquo;,{" "}
            <a href={DATA_URL} className="underline underline-offset-2">
              github.com/yaojingang/GEOLab
            </a>
            , licensed under{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-2">
              CC BY 4.0
            </a>
            . Cleaned, joined and aggregated for geo-observatory. The paper is &ldquo;From Citation Selection to Citation Absorption&rdquo; (arXiv:2604.25707).
          </p>
          <p>
            This site publishes only aggregates: medians, quartiles, rates and model coefficients. No rows, no cited URLs, no page text from the dataset.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Privacy</h2>
          <p>
            The checker fetches the page you submit, measures it in memory and returns numbers. It does not store the page, its text or the URL. There is a rate limit per network to keep the crawler polite.
          </p>
        </section>

        <section className="space-y-3">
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
