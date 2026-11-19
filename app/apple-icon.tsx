import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ikona na plochu iPhonu — tie isté dva prstene ako app/icon.svg. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4a6399",
        }}
      >
        <svg width="140" height="140" viewBox="0 0 64 64">
          <circle cx="25" cy="34" r="12" fill="none" stroke="#d6eaf5" strokeWidth="4" />
          <circle cx="39" cy="34" r="12" fill="none" stroke="#ffffff" strokeWidth="4" />
          <path d="M39 15l3 4h-6z" fill="#ffffff" />
        </svg>
      </div>
    ),
    size,
  );
}
