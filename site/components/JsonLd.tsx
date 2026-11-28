import { serialize, type JsonLd } from "@/lib/jsonld";

/** One <script type="application/ld+json"> per document. Server component; the JSON is escaped for a script body. */
export function JsonLdScript({ docs }: { docs: JsonLd[] }) {
  return (
    <>
      {docs.map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(d) }} />
      ))}
    </>
  );
}
