/*
 * The judge prompts of the LongMemEval benchmark, ported unchanged.
 *
 * Source: https://raw.githubusercontent.com/xiaowu0162/LongMemEval/main/src/evaluation/evaluate_qa.py
 *   function get_anscheck_prompt
 * Repository: https://github.com/xiaowu0162/LongMemEval, main at 9e0b455f4ef0e2ab8f2e582289761153549043fc;
 *   the file last changed in d6dc8b50a2d9ac0c99485ea28fa5755c62414c34 (2024-11-24).
 * Licence: MIT, Copyright (c) 2024 Di Wu. The licence text is at
 *   https://raw.githubusercontent.com/xiaowu0162/LongMemEval/main/LICENSE
 *   Permission is granted, free of charge, to use, copy, modify and distribute the software and its associated
 *   documentation files, provided the copyright notice and the permission notice are included in copies or
 *   substantial portions of the software. The software is provided "as is", without warranty of any kind.
 *
 * Each template keeps the file's own whitespace: the first one has a space before its blank line, the
 * knowledge-update one has none, and the "\n" sequences are the Python escapes for real newlines.
 */

export const JUDGE_MODEL = "gpt-4o-2024-08-06";
export const JUDGE_TEMPERATURE = 0;
export const JUDGE_MAX_TOKENS = 10;

const BASIC =
  "I will give you a question, a correct answer, and a response from a model. Please answer yes if the response contains the correct answer. Otherwise, answer no. If the response is equivalent to the correct answer or contains all the intermediate steps to get the correct answer, you should also answer yes. If the response only contains a subset of the information required by the answer, answer no. \n\nQuestion: {}\n\nCorrect Answer: {}\n\nModel Response: {}\n\nIs the model response correct? Answer yes or no only.";

const TEMPORAL =
  "I will give you a question, a correct answer, and a response from a model. Please answer yes if the response contains the correct answer. Otherwise, answer no. If the response is equivalent to the correct answer or contains all the intermediate steps to get the correct answer, you should also answer yes. If the response only contains a subset of the information required by the answer, answer no. In addition, do not penalize off-by-one errors for the number of days. If the question asks for the number of days/weeks/months, etc., and the model makes off-by-one errors (e.g., predicting 19 days when the answer is 18), the model's response is still correct. \n\nQuestion: {}\n\nCorrect Answer: {}\n\nModel Response: {}\n\nIs the model response correct? Answer yes or no only.";

const KNOWLEDGE_UPDATE =
  "I will give you a question, a correct answer, and a response from a model. Please answer yes if the response contains the correct answer. Otherwise, answer no. If the response contains some previous information along with an updated answer, the response should be considered as correct as long as the updated answer is the required answer.\n\nQuestion: {}\n\nCorrect Answer: {}\n\nModel Response: {}\n\nIs the model response correct? Answer yes or no only.";

const PREFERENCE =
  "I will give you a question, a rubric for desired personalized response, and a response from a model. Please answer yes if the response satisfies the desired response. Otherwise, answer no. The model does not need to reflect all the points in the rubric. The response is correct as long as it recalls and utilizes the user's personal information correctly.\n\nQuestion: {}\n\nRubric: {}\n\nModel Response: {}\n\nIs the model response correct? Answer yes or no only.";

const ABSTENTION =
  "I will give you an unanswerable question, an explanation, and a response from a model. Please answer yes if the model correctly identifies the question as unanswerable. The model could say that the information is incomplete, or some other information is given but the asked information is not.\n\nQuestion: {}\n\nExplanation: {}\n\nModel Response: {}\n\nDoes the model correctly identify the question as unanswerable? Answer yes or no only.";

export const JUDGE_TEMPLATES = {
  basic: BASIC,
  "temporal-reasoning": TEMPORAL,
  "knowledge-update": KNOWLEDGE_UPDATE,
  "single-session-preference": PREFERENCE,
  abstention: ABSTENTION,
} as const;

export type JudgeTemplate = keyof typeof JUDGE_TEMPLATES;

export function templateFor(questionId: string, questionType: string): JudgeTemplate {
  if (questionId.includes("_abs")) return "abstention";
  if (["single-session-user", "single-session-assistant", "multi-session"].includes(questionType)) return "basic";
  if (questionType === "temporal-reasoning" || questionType === "knowledge-update" || questionType === "single-session-preference") return questionType;
  throw new Error(`no judge prompt for question type "${questionType}"`);
}

export function judgePrompt(questionId: string, questionType: string, question: string, answer: unknown, response: string): string {
  const [a, b, c, d] = JUDGE_TEMPLATES[templateFor(questionId, questionType)].split("{}");
  return `${a}${question}${b}${String(answer)}${c}${response}${d}`;
}

export function verdict(reply: string): boolean {
  return reply.toLowerCase().includes("yes");
}
