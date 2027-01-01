import type { Metadata } from "next";
import { Calculator } from "@/components/tools";

export const metadata: Metadata = { title: "DP points calculator" };

export default function Page() {
  return (
    <>
            <h1>dp points calculator</h1>
      <p className="mut mid">Six subjects graded 1 to 7, plus up to 3 points from TOK and the extended essay. The maximum is 45.</p>
      <Calculator />
    </>
  );
}
