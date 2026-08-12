import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#faf9f6", padding: 12 }}>
        <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", overflow: "hidden", borderRadius: 38, background: "#252522" }}>
          <div style={{ position: "absolute", top: 0, right: 0, width: 51, height: 51, background: "#4263eb", borderBottomLeftRadius: 18 }} />
          <div style={{ position: "absolute", left: 48, top: 42, width: 18, height: 62, borderRight: "13px solid #faf9f6", borderBottom: "13px solid #faf9f6", borderRadius: "0 0 25px 0" }} />
          <div style={{ position: "absolute", left: 48, top: 112, width: 59, height: 2, borderRadius: 2, background: "#faf9f6", transform: "rotate(-5deg)", opacity: 0.8 }} />
        </div>
      </div>
    ),
    size,
  );
}
