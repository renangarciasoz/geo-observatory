/**
 * The dataset's question types, with the same rules the pipeline used to
 * label them (reference/pipeline/citation_features.py, classify_question_type),
 * so a question typed into the checker lands in the same bucket as the
 * dataset's questions and question_types.json applies to it.
 */
export type QuestionType = "how_to" | "comparison" | "list" | "which" | "why" | "what_is" | "opinion" | "other";

const PATTERNS: [RegExp, QuestionType][] = [
  [/(?:^|[\s,])how (?:to|do|can|should|would)\b/, "how_to"],
  [/\bvs\.?\b|\bversus\b|\bcompare|difference between|better.+or\b/, "comparison"],
  [/(?:^|[\s,])what (?:are|is) the (?:main |best |top |different )?(?:types?|kinds?|categories|ways|methods|forms?|examples?)\b/, "list"],
  [/(?:^|[\s,])(?:list|name|give|provide|enumerate)\b.+(?:types?|examples?|ways|methods)/, "list"],
  [/(?:^|[\s,])which\b/, "which"],
  [/(?:^|[\s,])why\b/, "why"],
  [/(?:^|[\s,])what (?:is|are|does|do)\b|(?:^|[\s,])define\b/, "what_is"],
  [/(?:^|[\s,])(?:should|would|is it|do you)\b.+\?/, "opinion"],
];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  how_to: "how to",
  comparison: "comparison",
  list: "list",
  which: "which",
  why: "why",
  what_is: "what is",
  opinion: "opinion",
  other: "other",
};

export function classifyQuestion(question: string): QuestionType {
  const q = question.toLowerCase().trim();
  for (const [re, type] of PATTERNS) if (re.test(q)) return type;
  return "other";
}
