import { ImageResponse } from "next/og";

import { isPublished } from "./lib/billing";
import { operator } from "./lib/operator";
import { getWedding } from "./lib/wedding";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Náhľad stránky";

/**
 * Náhľad pri zdieľaní odkazu (WhatsApp, Messenger, Facebook):
 * na svadbe meno páru, na hlavnej doméne názov produktu.
 */
export default async function OpengraphImage() {
  const wedding = await getWedding();
  const showWedding = wedding && isPublished(wedding);
  const kicker = showWedding ? "Pozývame vás na našu svadbu" : "Svadobná stránka pre snúbencov";
  const title = showWedding ? wedding.name : operator().product;
  const subtitle = showWedding
    ? "Všetky informácie a potvrdenie účasti"
    : "Pozvánky, RSVP, zoznam hostí, zasadací poriadok a playlist";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #d6eaf5 0%, #ffffff 50%, #b3d1ee 100%)",
          color: "#2f3f63",
          padding: 80,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 8, textTransform: "uppercase", color: "#4a6399" }}>
          {kicker}
        </div>
        <div style={{ fontSize: 96, marginTop: 28, lineHeight: 1.1 }}>{title}</div>
        <div style={{ fontSize: 34, marginTop: 32, color: "#475569" }}>{subtitle}</div>
      </div>
    ),
    size,
  );
}
