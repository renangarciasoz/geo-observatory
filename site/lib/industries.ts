/** The six industries with a known category in the dataset. Kept tiny so client code can import it without the JSON. */
export const INDUSTRIES = ["commerce", "finance", "healthcare", "local", "news", "technology"] as const;
export type Industry = (typeof INDUSTRIES)[number];

export function isIndustry(value: string): value is Industry {
  return (INDUSTRIES as readonly string[]).includes(value);
}
