import type { DayPlan, Roleplay } from "@shared/types";

/** Biến hội thoại mẫu thành kịch bản để luyện ở chế độ không có AI */
export function dialogueToRoleplay(plan: DayPlan): Roleplay | undefined {
  const d = plan.dialogue;
  if (!d || d.lines.length < 2) return undefined;
  const a = d.lines[0].s;
  const script: Roleplay["script"] = [];
  for (let i = 0; i < d.lines.length - 1; i++) {
    if (d.lines[i].s === a && d.lines[i + 1].s !== a) script.push({ ai: d.lines[i].en, expect: d.lines[i + 1].en, hintVi: `Ý cần nói: ${d.lines[i + 1].vi}` });
  }
  if (!script.length) return undefined;
  const b = d.lines.find((l) => l.s !== a)?.s ?? "You";
  return { id: `dlg-${plan.day}`, titleVi: d.title, scenarioVi: d.contextVi, aiRole: a, userRole: b, goalsVi: plan.objectives, opener: script[0].ai, hints: plan.grammar?.patterns.slice(0, 3).map((p) => p.en) ?? [], level: "A1", script };
}

export function lessonContext(plan: DayPlan) {
  return [
    `Bài ngày ${plan.day}: ${plan.title} (${plan.titleVi})`,
    plan.vocab.length ? `Từ vựng: ${plan.vocab.map((v) => `${v.en} (${v.vi})`).join(", ")}` : "",
    plan.grammar ? `Ngữ pháp: ${plan.grammar.title} – mẫu: ${plan.grammar.patterns.map((p) => p.en).join(" | ")}` : "",
    plan.dialogue ? `Tình huống: ${plan.dialogue.contextVi}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

