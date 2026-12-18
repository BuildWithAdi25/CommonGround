import { ImageResponse } from "next/og";

export const alt =
  "CommonGround — Find your space. Plan your time. Make it yours.";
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
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#7A0404",
          color: "#F5ECE0",
          padding: "64px",
          borderRight: "28px solid #F2542D",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 24,
            letterSpacing: "0.14em",
            color: "#F2542D",
          }}
        >
          <span>COMMONGROUND</span>
          <span style={{ color: "#F5ECE0", fontSize: 18 }}>
            GLOBAL OPEN-SPACE NETWORK
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 84,
            fontWeight: 900,
            lineHeight: 0.88,
            letterSpacing: "-0.02em",
          }}
        >
          <span>FIND YOUR SPACE.</span>
          <span>PLAN YOUR TIME.</span>
          <span style={{ color: "#F2542D" }}>MAKE IT YOURS.</span>
        </div>
        <div style={{ fontSize: 26, opacity: 0.88 }}>
          Live occupancy, visit planning, day passes &amp; civic intelligence.
        </div>
      </div>
    ),
    { ...size }
  );
}
