import type { Metadata } from "next";
import Logo from "./components/Logo";

export const metadata: Metadata = { title: "Page not found | The Glass Heart" };

export default function NotFound() {
  return (
    <main id="main" style={{ paddingBlock: "clamp(4rem, 14vh, 9rem)" }}>
      <div className="shell">
        <Logo size={96} empty />
        <h1 style={{ marginTop: "2rem" }}>Nothing in this one</h1>
        <p style={{ marginTop: "1.25rem" }}>There&apos;s no page at this address.</p>
        <p style={{ marginTop: "2rem", display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <a href="/" className="btn btn--primary">
            Go to the research
          </a>
          <a href="/lab" className="btn btn--ghost">
            Try the model
          </a>
        </p>
      </div>
    </main>
  );
}
