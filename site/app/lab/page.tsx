import type { Metadata } from "next";
import LabClient from "./LabClient";

export const metadata: Metadata = {
  title: "Model lab | Heart failure risk research",
  description:
    "Explore a browser-based XGBoost demonstration with synthetic patients, adjustable inputs, and original-patient TreeSHAP explanations.",
};

export default function LabPage() {
  return (
    <main id="main">
      <LabClient />
    </main>
  );
}
