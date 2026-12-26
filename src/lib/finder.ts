import { api } from "./api";

/* Finder: a few questions, then the credit card or mutual funds that fit. The questions come from the API
   (so the web and the stored results always agree on what can be asked), and every possible set of answers
   is worked out on the server ahead of time. */

export type QuizName = "cards" | "funds";
export type Option = { id: string; label: string; hint: string | null };
export type Question = { id: string; text: string; hint: string | null; options: Option[]; when: Record<string, string[]> };
export type Quiz = { name: QuizName; questions: Question[]; paths: number; data_as_of: string | null; funds?: number; cards?: number };
export type Answers = Record<string, string>;

export type CardValue = { rewards: number; perks: number; fee: number; net: number; best_cat: string | null };
export type Card = {
  id: string; name: string; bank: string; url: string; networks: string[]; upi: boolean; joining: number; annual: number; waiver: number | null;
  forex: number; lounge_dom: number; lounge_intl: number; highlights: string[]; caveat: string | null; value?: CardValue; why: string[];
};
export type CardResult = { pick: Card; others: Card[]; summary: string; notes: string[]; disclaimer: string };

export type FundPick = {
  isin: string; name: string; house: string | null; category: string; about: string; why: string; role: string;
  facts: { label: string; value: string }[]; risk: string | null; since: string | null; held?: boolean;
};
export type FundResult = { picks: FundPick[]; profile: string; summary: string; notes: string[]; disclaimer: string; status: "ok" | "no_data" };

export type Answered<R> = { quiz: QuizName; key: string; answers: Answers; result: R; computed_at: string; paths: number };

export const getQuiz = (name: QuizName) => api<Quiz>(`/api/finder/${name}/questions`);
export const answer = <R,>(name: QuizName, answers: Answers) => api<Answered<R>>(`/api/finder/${name}`, { body: { answers } });

export const applies = (q: Question, a: Answers) => Object.entries(q.when).every(([k, allowed]) => allowed.includes(a[k]));

/** The next question this path asks, or null once every question it needs is answered. */
export const nextQuestion = (quiz: Quiz, a: Answers) => quiz.questions.find((q) => !(q.id in a) && applies(q, a)) ?? null;

/** Questions this path will still ask, as far as the answers so far tell (branches add theirs once chosen). */
export const remaining = (quiz: Quiz, a: Answers) => quiz.questions.filter((q) => !(q.id in a) && applies(q, a)).length;
