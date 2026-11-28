/** Number formatting shared by the posts, the home page and the key numbers. */

/** "61st", "72nd", "73rd", "74th", "111th": the English ordinal for a whole number. */
export function ordinal(n: number): string {
  const v = Math.round(n);
  const mod100 = Math.abs(v) % 100;
  const mod10 = Math.abs(v) % 10;
  const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th";
  return `${v.toLocaleString("en-US")}${suffix}`;
}
