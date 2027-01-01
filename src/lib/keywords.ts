/**
 * The first guess at which points of a mark scheme a written answer has. The student can correct it afterwards.
 * Both versions of the site use this file.
 */
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁻ˣⁿ";
const PLAIN = "0123456789-xn";

/** Writes the same thing the same way: "x²=9" and "x^2 = 9", "15,000" and "15 000", "−3" and "-3". */
export function normal(s: string) {
  return s
    .toLowerCase()
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻ˣⁿ]+/g, (m) => "^" + [...m].map((c) => PLAIN[SUP.indexOf(c)]).join("") + "|")
    .replace(/\|(?!\d)/g, "") // the bar only stays between a power and the next digit, as in 3p⁶3d⁹
    .replace(/[−–]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/\*/g, "×")
    .replace(/(\d)[\s,](?=\d{3}(?!\d))/g, "$1")
    .replace(/\s*([=+\-×÷/<>≤≥≈^(),])\s*/g, "$1");
}

/** True if the answer has the keyword. The number 10 is not found inside 100 or 210, but 2.21 is found in 2.214 and 78 in 78.3. */
export function hasKeyword(answer: string, keyword: string) {
  const text = normal(answer);
  const key = normal(keyword.trim());
  if (!key) return false;
  for (let i = text.indexOf(key); i >= 0; i = text.indexOf(key, i + 1)) {
    const before = text.slice(0, i);
    const after = text.slice(i + key.length);
    const cutStart = /^\d/.test(key) && /\d\.?$/.test(before);
    const cutEnd = /(^|[^\d.])\d+$/.test(key) && /^\d/.test(after);
    if (!cutStart && !cutEnd) return true;
  }
  return false;
}
