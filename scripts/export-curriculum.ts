// Xuất giáo trình 150 ngày ra docs/CURRICULUM.md từ chính dữ liệu phần mềm sử dụng.
// Chạy: npm run export:curriculum
import { writeFileSync } from "node:fs";
import { CURRICULUM, PHASES, curriculumStats } from "../shared/curriculum/index";
import { ROLEPLAYS } from "../shared/curriculum/roleplays";
import { TRACKS } from "../shared/occupational";
import { RECEPTIVE_BANK, RECEPTIVE_TOPICS, STUDY_VOCAB } from "../shared/receptive/index";

const TYPE_VI: Record<string, string> = { lesson: "Bài học", practice: "Thực hành – đóng vai", review: "Ôn tập & kiểm tra tuần", consolidation: "Củng cố", "monthly-test": "Kiểm tra cuối tháng", "final-test": "Kiểm tra đầu ra" };
const s = curriculumStats();
const uniq = (a: { en: string }[]) => new Set(a.map((v) => v.en.toLowerCase())).size;
const out: string[] = [
  "# Giáo trình ENGLISH FROM ZERO – 150 DAYS",
  "",
  "> Tệp này được tạo tự động từ dữ liệu giáo trình trong `shared/curriculum/` (`npm run export:curriculum`). Nội dung do dự án tự biên soạn.",
  "",
  `**Thống kê:** ${s.days} ngày (bài học ${s.byType.lesson}, thực hành ${s.byType.practice}, ôn tập & kiểm tra tuần ${s.byType.review}, củng cố ${s.byType.consolidation}, kiểm tra tháng ${s.byType["monthly-test"]}, kiểm tra đầu ra ${s.byType["final-test"]}) · ${s.uniqueWords} từ/cụm từ chủ động · ${s.grammarPoints} điểm ngữ pháp · ${s.dialogues} hội thoại (${s.dialogueLines} lượt lời) · ${s.listeningQuestions} câu hỏi nghe · ${s.speakingPrompts} đề nói · ${s.reflexItems} câu phản xạ · ${s.roleplays} kịch bản đóng vai.`,
  "",
];
for (const ph of PHASES) {
  out.push(`## Giai đoạn ${ph.id} (ngày ${ph.days[0]}–${ph.days[1]}): ${ph.titleVi}`, "", ...ph.goalsVi.map((g) => `- ${g}`), "");
  for (const d of CURRICULUM.filter((x) => x.phase === ph.id)) {
    out.push(`### Ngày ${d.day} – ${d.titleVi} _(${TYPE_VI[d.type]}${d.week ? `, tuần ${d.week}` : ""})_`, "");
    out.push(`*${d.title}*`, "");
    out.push("**Mục tiêu:** " + d.objectives.join("; "), "");
    if (d.type === "lesson") {
      out.push("**Từ vựng:** " + d.vocab.map((v) => `${v.en} /${v.ipa}/ (${v.vi})`).join(" · "), "");
      if (d.grammar) out.push(`**Ngữ pháp:** ${d.grammar.titleVi} (${d.grammar.title}) – ${d.grammar.patterns.map((p) => `“${p.en}”`).join(", ")}`, "");
      if (d.pron) out.push(`**Phát âm:** ${d.pron.focus}`, "");
      if (d.dialogue) out.push(`**Hội thoại:** ${d.dialogue.title} (${d.dialogue.lines.length} lượt)`, "");
    }
    if (d.roleplay) out.push(`**Đóng vai:** ${d.roleplay.titleVi} – ${d.roleplay.scenarioVi}`, "");
    out.push(`**Nhiệm vụ:** ${d.taskVi}`, "");
  }
}
out.push("## Kịch bản đóng vai theo tuần", "", ...Object.entries(ROLEPLAYS).map(([w, r]) => `- Tuần ${w}: **${r.titleVi}** – ${r.scenarioVi}`), "");
out.push("## Tiếng Anh chuyên ngành (module bổ sung)", "");
for (const t of TRACKS) out.push(`### ${t.titleVi} (khuyến nghị sau ngày ${t.recommendAfterDay})`, "", t.descVi, "", "Tình huống: " + t.scenarios.map((x) => x.titleVi).join(" · "), "", "Từ vựng: " + t.vocab.map((v) => `${v.en} (${v.vi})`).join(" · "), "");
out.push("## Ngân hàng từ nhận biết (receptive vocabulary)", "", `${RECEPTIVE_BANK.length} từ/cụm từ thông dụng cần HIỂU khi nghe/đọc, mở dần theo giai đoạn, luyện ở Ôn tập → Từ nhận biết. Tổng vốn từ chương trình: ${uniq(STUDY_VOCAB)} từ/cụm từ học chủ động (bài học + chuyên ngành) + ${uniq(RECEPTIVE_BANK)} từ nhận biết = ${uniq([...STUDY_VOCAB, ...RECEPTIVE_BANK])} từ/cụm từ khác nhau.`, "");
for (const t of RECEPTIVE_TOPICS) out.push(`### Giai đoạn ${t.phase} – ${t.topic}`, "", RECEPTIVE_BANK.filter((v) => v.topic === t.topic).map((v) => `${v.en} /${v.ipa}/ (${v.vi})`).join(" · "), "");
writeFileSync("docs/CURRICULUM.md", out.join("\n"));
console.log(`Đã ghi docs/CURRICULUM.md (${out.length} dòng)`);
