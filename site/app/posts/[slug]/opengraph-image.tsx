import { ImageResponse } from "next/og";
import { keyNumbers } from "@/lib/keyNumbers";
import { getAllPosts, getPost } from "@/lib/posts";

/**
 * One Open Graph image per post: the question, the post's first key number
 * (from the same data the post reads), and the data credit. Node runtime so
 * the images are built once with the pages. Only the slugs that exist are
 * built; any other slug is a 404, never a render error (ADR 0026). If the
 * key number cannot be read, the image falls back to the title alone rather
 * than failing with a 5xx.
 */
export const alt = "A finding from geo-observatory with its key number";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

const FRAME = { width: "100%", height: "100%", display: "flex", background: "#faf7f2", color: "#1c1917", padding: 64, fontFamily: "Georgia, serif" } as const;
const SANS = "Helvetica, Arial, sans-serif";

function fallbackImage(title: string) {
  return new ImageResponse(
    (
      <div style={FRAME}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 600 }}>
            <span>
              geo<span style={{ color: "#ea580c" }}>·</span>observatory
            </span>
          </div>
          <div style={{ fontSize: 54, lineHeight: 1.1, fontWeight: 600, letterSpacing: -1 }}>{title}</div>
          <div style={{ fontFamily: SANS, fontSize: 22, color: "#6b6460" }}>Data: GEO Citation Lab (CC BY 4.0) · one snapshot, 2026</div>
        </div>
      </div>
    ),
    size,
  );
}

export default async function PostOpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  const title = post?.title ?? "geo-observatory";
  try {
    // Explainers carry no dataset number; their image shows the label instead.
    const stat = post?.kind === "explainer" ? undefined : keyNumbers(slug)[0];
    const question = post?.kind === "explainer" ? "Explainer" : (post?.question ?? "geo-observatory");
    return new ImageResponse(
      (
        <div style={FRAME}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 600 }}>
              <span>
                geo<span style={{ color: "#ea580c" }}>·</span>observatory
              </span>
              <span style={{ color: "#6b6460", fontFamily: SANS, fontWeight: 400 }}>· {question}</span>
            </div>
            <div style={{ display: "flex", gap: 40, alignItems: "flex-end" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
                <div style={{ fontSize: 54, lineHeight: 1.1, fontWeight: 600, letterSpacing: -1 }}>{title}</div>
              </div>
              {stat && (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", minWidth: 300, borderLeft: "3px solid #ea580c", paddingLeft: 28 }}>
                  {/* Satori needs an explicit display: flex on any div with more than one child. */}
                  <div style={{ display: "flex", alignItems: "baseline", fontSize: 96, lineHeight: 1, fontWeight: 600 }}>
                    <span>{stat.value}</span>
                    {stat.unit ? <span style={{ fontSize: 30, color: "#6b6460", marginLeft: 8 }}>{stat.unit}</span> : null}
                  </div>
                  <div style={{ fontSize: 24, color: "#6b6460", fontFamily: SANS, textAlign: "right", marginTop: 10, maxWidth: 380 }}>{stat.label}</div>
                </div>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: SANS, fontSize: 22, color: "#6b6460" }}>
              <span>Data: GEO Citation Lab (CC BY 4.0) · one snapshot, 2026</span>
              <span>{stat?.source ?? ""}</span>
            </div>
          </div>
        </div>
      ),
      size,
    );
  } catch (err) {
    console.error("post image fell back to the title:", slug, err instanceof Error ? err.name : typeof err);
    return fallbackImage(title);
  }
}
