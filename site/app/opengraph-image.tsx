import { ImageResponse } from "next/og";

// Node runtime on purpose: the edge runtime disables static generation for
// this route, and the image never changes, so it should be built once.
export const alt = "geo-observatory: will AI answers lean on your page?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#faf7f2",
          color: "#1c1917",
          padding: 72,
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, fontWeight: 600 }}>
            <svg width="56" height="56" viewBox="0 0 64 64">
              <rect width="64" height="64" rx="16" fill="#1c1917" />
              <ellipse cx="32" cy="32" rx="22" ry="22" fill="none" stroke="#f3ede6" strokeOpacity="0.3" strokeWidth="2" />
              <path d="M24 19h12l6 6v20a2 2 0 0 1-2 2H24a2 2 0 0 1-2-2V21a2 2 0 0 1 2-2z" fill="#f3ede6" />
              <rect x="26" y="29" width="12" height="2.4" rx="1.2" fill="#ea580c" />
              <rect x="26" y="34" width="9" height="2.4" rx="1.2" fill="#1c1917" fillOpacity="0.4" />
              <rect x="26" y="39" width="11" height="2.4" rx="1.2" fill="#1c1917" fillOpacity="0.4" />
              <circle cx="51" cy="21" r="3.8" fill="#10a37f" />
              <circle cx="14" cy="44" r="3.8" fill="#4285f4" />
              <circle cx="43" cy="51.5" r="3.8" fill="#20808d" />
            </svg>
            <span>
              geo<span style={{ color: "#ea580c" }}>·</span>observatory
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 76, lineHeight: 1.05, fontWeight: 600, letterSpacing: -1 }}>Will AI answers lean on your page?</div>
            <div style={{ fontSize: 30, color: "#6b6460", fontFamily: "Helvetica, Arial, sans-serif" }}>
              Check a URL against the pages ChatGPT, Google AI Overviews and Perplexity actually relied on.
            </div>
          </div>
          <div style={{ display: "flex", gap: 14, fontFamily: "Helvetica, Arial, sans-serif", fontSize: 22, color: "#6b6460" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, background: "#10a37f" }} /> ChatGPT
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, background: "#4285f4" }} /> Google AI Overviews
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, background: "#20808d" }} /> Perplexity
            </span>
            <span style={{ marginLeft: "auto" }}>Data: GEO Citation Lab (CC BY 4.0)</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
