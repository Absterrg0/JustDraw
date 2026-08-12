import { ImageResponse } from "next/og";

export const alt = "JustDraw — A calm canvas for clear ideas.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#faf9f6", color: "#252522", padding: "55px 64px", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -230, right: -118, width: 610, height: 610, border: "1px solid #d9d7cf", borderRadius: 999 }} />
        <div style={{ position: "absolute", top: -172, right: -60, width: 480, height: 480, border: "1px solid #d9d7cf", borderRadius: 999 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 66, height: 66, display: "flex", position: "relative", overflow: "hidden", borderRadius: 18, background: "#252522" }}>
              <div style={{ position: "absolute", top: 0, right: 0, width: 22, height: 22, background: "#4263eb", borderBottomLeftRadius: 7 }} />
              <div style={{ position: "absolute", left: 22, top: 16, width: 8, height: 26, borderRight: "6px solid #faf9f6", borderBottom: "6px solid #faf9f6", borderRadius: "0 0 12px 0" }} />
              <div style={{ position: "absolute", left: 17, top: 46, width: 27, height: 1, background: "#faf9f6", transform: "rotate(-7deg)", opacity: 0.8 }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 31, fontWeight: 700, letterSpacing: -1.5 }}>JustDraw</span><span style={{ marginTop: 2, fontSize: 12, color: "#74746e", fontWeight: 700, letterSpacing: 2.2 }}>THOUGHTFUL SKETCHBOOK</span></div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 710 }}>
            <span style={{ fontSize: 74, fontWeight: 700, letterSpacing: -4.5, lineHeight: 1.02 }}>A calm canvas<br />for clear ideas.</span>
            <span style={{ marginTop: 22, fontSize: 25, color: "#565650", lineHeight: 1.3 }}>A local-first drawing space for systems, flows, and the work before the work.</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#4263eb", fontSize: 17, fontWeight: 700, letterSpacing: 0.4 }}><span style={{ width: 34, height: 2, background: "#4263eb" }} /> LOCAL CANVAS · YOUR IDEAS STAY WITH YOU</div>
        </div>
      </div>
    ),
    size,
  );
}
