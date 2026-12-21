// Bộ kiểm tra lỗi theo quy tắc – dùng ở CHẾ ĐỘ CƠ BẢN (không có AI).
// Tập trung vào các lỗi điển hình của người Việt. Không thay thế được gia sư AI:
// chỉ phát hiện các mẫu lỗi đã biết, nên câu không bị báo lỗi chưa chắc đã hoàn toàn đúng.
import type { TutorFeedback } from "../types";
import { bestMatch, normalize } from "./scoring";

interface Found {
  category: string;
  wrong: string;
  right: string;
  explainVi: string;
}

const BASE_VERBS = [
  "go", "work", "like", "live", "have", "eat", "drink", "play", "study", "watch", "read", "write", "speak", "talk",
  "want", "need", "know", "think", "come", "get", "make", "take", "see", "drive", "cook", "teach", "learn", "love",
  "use", "help", "start", "finish", "buy", "sell", "visit", "call", "check", "send", "meet", "wake", "sleep", "run",
  "walk", "swim", "listen", "understand", "agree", "do", "travel", "stay", "leave", "arrive", "open", "close", "wash",
];
const THIRD: Record<string, string> = { go: "goes", have: "has", do: "does", watch: "watches", wash: "washes", study: "studies", teach: "teaches", finish: "finishes", fly: "flies" };
const third = (v: string) => THIRD[v] ?? (/(s|sh|ch|x|o)$/.test(v) ? v + "es" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ies" : v + "s");
const PAST: Record<string, string> = {
  go: "went", have: "had", eat: "ate", drink: "drank", see: "saw", come: "came", get: "got", make: "made", take: "took",
  buy: "bought", meet: "met", write: "wrote", read: "read", speak: "spoke", drive: "drove", teach: "taught", know: "knew",
  think: "thought", sleep: "slept", run: "ran", swim: "swam", send: "sent", sell: "sold", leave: "left", understand: "understood",
  do: "did", wake: "woke", is: "was", are: "were", am: "was", begin: "began", forget: "forgot", give: "gave", find: "found",
};
const past = (v: string) => PAST[v] ?? (v.endsWith("e") ? v + "d" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ied" : v + "ed");
const JOBS = ["engineer", "teacher", "doctor", "nurse", "student", "worker", "accountant", "manager", "driver", "farmer", "designer", "developer", "salesperson", "secretary", "technician", "supervisor", "architect", "officer", "lawyer", "director"];
const ADJ = ["happy", "tired", "busy", "hungry", "thirsty", "sad", "fine", "ok", "ready", "sick", "late", "free", "married", "single", "angry", "sorry", "hot", "cold", "bored", "interested", "nervous", "good", "beautiful", "tall", "short", "young", "old"];
const SUBJ_BE: Record<string, string> = { i: "am", you: "are", we: "are", they: "are", he: "is", she: "is", it: "is" };
const PAST_MARKERS = /\b(yesterday|last (night|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)|\d+ (days?|weeks?|months?|years?) ago|ago)\b/i;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const vb = (list: string[]) => `(${list.join("|")})`;
// đầu mệnh đề: đầu câu, sau dấu câu hoặc sau liên từ – tránh báo nhầm "make it work"
const CLAUSE = String.raw`(?:[,.!?;]\s*|\b(?:and|but|so|because|when|if|that|think|know|believe|hope)\s+|^)`;
const prefixOf = (m: string) => m.match(new RegExp("^" + CLAUSE, "i"))?.[0] ?? "";

type Rule = (s: string) => { out: string; found?: Found } | null;

const rules: Rule[] = [
  // "i" viết thường
  (s) => (/(^|\s)i(\s|'|$)/.test(s) ? { out: s.replace(/(^|\s)i(?=\s|'|$)/g, "$1I") } : null),
  // I am agree
  (s) => {
    const m = s.match(/\b(I am|I'm|you are|we are|they are|he is|she is)\s+(agree|disagree)\b/i);
    if (!m) return null;
    const subj = m[1].split(/\s|'/)[0];
    const verb = /^(he|she)$/i.test(subj) ? m[2] + "s" : m[2];
    return { out: s.replace(m[0], `${subj} ${verb}`), found: { category: "be+verb", wrong: m[0], right: `${subj} ${verb}`, explainVi: `"${m[2]}" là động từ, không dùng "am/is/are" phía trước.` } };
  },
  // be + động từ nguyên mẫu: I am go -> I go
  (s) => {
    const re = new RegExp(`\\b(I am|I'm|you are|you're|we are|we're|they are|they're|he is|he's|she is|she's|it is)\\s+(usually |always |often |sometimes |never )?${vb(BASE_VERBS)}\\b(?!ing)`, "i");
    const m = s.match(re);
    if (!m) return null;
    const subj = m[1].split(/\s|'/)[0];
    const adv = m[2] ?? "";
    const v = m[3].toLowerCase();
    const isThird = /^(he|she|it)$/i.test(subj);
    const right = `${subj} ${adv}${isThird ? third(v) : v}`;
    return {
      out: s.replace(m[0], right),
      found: {
        category: "be+verb",
        wrong: m[0],
        right,
        explainVi: `Không dùng "am/is/are" cùng với động từ thường "${v}". Thói quen/sự thật → hiện tại đơn: ${right}. (Nếu muốn nói việc đang diễn ra thì dùng ${m[1]} ${v}ing.)`,
      },
    };
  },
  // didn't went / did you went
  (s) => {
    const entries = Object.entries(PAST).filter(([b]) => !["is", "are", "am", "read"].includes(b));
    for (const [base, p] of entries) {
      const re = new RegExp(`\\b(didn't|did not|did (?:you|he|she|they|we|I|it))\\s+${p}\\b`, "i");
      const m = s.match(re);
      if (m) return { out: s.replace(m[0], `${m[1]} ${base}`), found: { category: "did+past", wrong: m[0], right: `${m[1]} ${base}`, explainVi: `Sau "did/didn't" dùng động từ nguyên mẫu (${base}), không dùng dạng quá khứ (${p}).` } };
    }
    return null;
  },
  // He don't
  (s) => {
    const m = s.match(/\b(he|she|it)\s+don't\b/i);
    return m ? { out: s.replace(m[0], `${m[1]} doesn't`), found: { category: "missing-s", wrong: m[0], right: `${m[1]} doesn't`, explainVi: `Với he/she/it dùng "doesn't", không dùng "don't".` } } : null;
  },
  // Does he goes
  (s) => {
    const m = s.match(/\b(does|doesn't|does not)\s+(he|she|it)?\s*(goes|has|does|works|likes|lives|watches|plays|studies|wants|needs)\b/i);
    if (!m) return null;
    const base = m[3].toLowerCase() === "has" ? "have" : m[3].toLowerCase() === "studies" ? "study" : m[3].replace(/es$/, (x) => (/(sh|ch|o|x|ss)es$/.test(m[3]) ? "" : x)).replace(/s$/, "");
    const right = m[0].replace(m[3], base);
    return { out: s.replace(m[0], right), found: { category: "does+verb-s", wrong: m[0], right, explainVi: `Sau "does/doesn't" dùng động từ nguyên mẫu (${base}).` } };
  },
  // thiếu -s ngôi thứ ba: He go -> He goes
  (s) => {
    const re = new RegExp(`${CLAUSE}(he|she|it|my (?:father|mother|brother|sister|wife|husband|son|daughter|boss|friend|manager|colleague))\\s+(usually |always |often |sometimes |never |also )?${vb(BASE_VERBS)}\\b(?!ing)`, "i");
    const m = s.match(re);
    if (!m) return null;
    if (/\b(can|will|should|must|could|would|did|does|didn't|doesn't|to)\s+$/i.test(s.slice(0, m.index))) return null;
    const v = m[3].toLowerCase();
    if (PAST_MARKERS.test(s)) return null;
    const right = `${m[1]} ${m[2] ?? ""}${third(v)}`;
    return { out: s.replace(m[0], prefixOf(m[0]) + right), found: { category: "missing-s", wrong: m[0], right, explainVi: `Với chủ ngữ ngôi thứ ba số ít (he/she/it/một người), động từ hiện tại đơn thêm -s/-es: ${v} → ${third(v)}.` } };
  },
  // thiếu to be: I happy / She from / I engineer
  (s) => {
    const re = new RegExp(`${CLAUSE}(I|you|we|they|he|she|it)\\s+(very |so |not )?(${[...ADJ, "from", "a", "an", ...JOBS].join("|")})\\b`, "i");
    const m = s.match(re);
    if (!m) return null;
    const subj = m[1];
    const be = SUBJ_BE[subj.toLowerCase()];
    let rest = `${m[2] ?? ""}${m[3]}`;
    if (JOBS.includes(m[3].toLowerCase())) rest = `${m[2] ?? ""}${/^[aeiou]/i.test(m[3]) ? "an" : "a"} ${m[3]}`;
    const right = `${subj} ${be} ${rest}`;
    return { out: s.replace(m[0], prefixOf(m[0]) + right), found: { category: "missing-be", wrong: m[0], right, explainVi: `Tiếng Việt nói "Tôi vui", nhưng tiếng Anh cần động từ "to be" trước tính từ, danh từ hoặc "from": ${right}.` } };
  },
  // thiếu mạo từ trước nghề nghiệp: I am engineer
  (s) => {
    const re = new RegExp(`\\b(am|is|are|I'm|he's|she's)\\s+(${JOBS.join("|")})\\b`, "i");
    const m = s.match(re);
    if (!m) return null;
    const art = /^[aeiou]/i.test(m[2]) ? "an" : "a";
    const right = `${m[1]} ${art} ${m[2]}`;
    return { out: s.replace(m[0], right), found: { category: "article", wrong: m[0], right, explainVi: `Nói về nghề nghiệp của một người, cần "a/an" trước danh từ số ít: ${art} ${m[2]}.` } };
  },
  // I have 30 years old
  (s) => {
    const m = s.match(/\b(I|he|she|you|we|they)\s+(have|has)\s+(\d+)\s+years? old\b/i);
    if (!m) return null;
    const right = `${m[1]} ${SUBJ_BE[m[1].toLowerCase()]} ${m[3]} years old`;
    return { out: s.replace(m[0], right), found: { category: "age", wrong: m[0], right, explainVi: `Nói tuổi dùng "to be", không dùng "have": ${right}.` } };
  },
  // I very like
  (s) => {
    const m = s.match(/\b(I|we|they|you)\s+very\s+(like|love|want|enjoy)\b/i);
    return m ? { out: s.replace(m[0], `${m[1]} really ${m[2]}`), found: { category: "word-order", wrong: m[0], right: `${m[1]} really ${m[2]}`, explainVi: `"very" không đứng trước động từ. Dùng "really like" hoặc "like ... very much".` } } : null;
  },
  // open/close the light
  (s) => {
    const m = s.match(/\b(open|close)\s+the\s+(light|lights|fan|tv|air conditioner|computer)\b/i);
    if (!m) return null;
    const v = m[1].toLowerCase() === "open" ? "turn on" : "turn off";
    return { out: s.replace(m[0], `${v} the ${m[2]}`), found: { category: "word-choice", wrong: m[0], right: `${v} the ${m[2]}`, explainVi: `Với thiết bị điện, tiếng Anh dùng "turn on / turn off", không dùng "open / close" (dịch từ "mở/tắt").` } };
  },
  // because ... so
  (s) => {
    const m = s.match(/^(\s*)because\b([^,]+),?\s*so\b/i);
    return m ? { out: s.replace(/,?\s*so\b/i, ","), found: { category: "because-so", wrong: "because ... so ...", right: "because ..., ... / ..., so ...", explainVi: `Tiếng Việt nói "vì... nên...", nhưng tiếng Anh chỉ dùng MỘT từ: "because" HOẶC "so".` } } : null;
  },
  // In my opinion, I think
  (s) => {
    const m = s.match(/\bin my opinion,?\s+I think\b/i);
    return m ? { out: s.replace(/,?\s+I think\b/i, ","), found: { category: "redundancy", wrong: m[0], right: "In my opinion,", explainVi: `"In my opinion" và "I think" cùng nghĩa – chỉ dùng một.` } } : null;
  },
  // suggest you to
  (s) => {
    const m = s.match(/\bsuggest (you|him|her|them|us) to (\w+)/i);
    return m ? { out: s.replace(m[0], `suggest ${m[1]} ${m[2]}`), found: { category: "verb-pattern", wrong: m[0], right: `suggest ${m[1]} ${m[2]}`, explainVi: `"suggest" không đi với "somebody to do". Dùng "suggest + V-ing" hoặc "suggest (that) somebody + V".` } } : null;
  },
  // discuss about
  (s) => {
    const m = s.match(/\bdiscuss about\b/i);
    return m ? { out: s.replace(m[0], "discuss"), found: { category: "preposition", wrong: m[0], right: "discuss", explainVi: `"discuss" không cần "about": discuss the plan.` } } : null;
  },
  // more better
  (s) => {
    const m = s.match(/\bmore (better|worse|bigger|smaller|cheaper|faster|easier|older|younger)\b/i);
    return m ? { out: s.replace(m[0], m[1]), found: { category: "comparative", wrong: m[0], right: m[1], explainVi: `"${m[1]}" đã là dạng so sánh hơn, không thêm "more".` } } : null;
  },
  // If ... will (trong mệnh đề if)
  (s) => {
    const m = s.match(/\bif (\w+) will (\w+)/i);
    return m ? { out: s.replace(m[0], `if ${m[1]} ${/^(he|she|it)$/i.test(m[1]) ? third(m[2]) : m[2]}`), found: { category: "conditional", wrong: m[0], right: `if ${m[1]} ${m[2]}...`, explainVi: `Trong mệnh đề "if" (điều kiện loại 1) dùng hiện tại đơn, không dùng "will".` } } : null;
  },
  // Quá khứ: Yesterday I go -> went
  (s) => {
    if (!PAST_MARKERS.test(s)) return null;
    const re = new RegExp(`\\b(I|you|we|they|he|she|it)\\s+${vb(BASE_VERBS.filter((v) => v !== "do"))}(s|es)?\\b(?!ing)`, "i");
    const m = s.match(re);
    if (!m) return null;
    if (/\b(will|can|did|didn't|to|going to)\s+$/i.test(s.slice(0, m.index))) return null;
    const v = m[2].toLowerCase();
    const right = `${m[1]} ${past(v)}`;
    return { out: s.replace(m[0], right), found: { category: "past-tense", wrong: m[0], right, explainVi: `Câu có mốc thời gian quá khứ (yesterday, last..., ago) nên động từ chia quá khứ: ${v} → ${past(v)}.` } };
  },
];

const PRAISE = [
  "Em đã truyền đạt được ý muốn nói.",
  "Ý của bạn đã rõ ràng – chỉ cần chỉnh một chút!",
  "Rất tốt, bạn đã dám nói. Cùng sửa nhỏ nhé.",
  "Người nghe đã hiểu ý bạn. Hãy làm câu chính xác hơn.",
];

export interface CheckOptions {
  expected?: string[]; // các đáp án mẫu (nếu có bài cụ thể)
}

export function checkSentence(input: string, opts: CheckOptions = {}): TutorFeedback {
  const original = input.trim().replace(/\s+/g, " ");
  const words = original.split(" ").filter(Boolean);
  if (words.length === 0)
    return { conveyed: false, praiseVi: "Hãy thử nói hoặc gõ một câu nhé – sai cũng không sao!", corrected: "", explanationVi: "", natural: null, errors: [], followUp: "Thử lại nào.", source: "rules" };

  let s = original;
  const errors: Found[] = [];
  for (let pass = 0; pass < 2; pass++) {
    for (const rule of rules) {
      const r = rule(s);
      if (r && r.out !== s) {
        s = r.out;
        if (r.found && !errors.some((e) => e.category === r.found!.category && e.wrong === r.found!.wrong)) errors.push(r.found);
      }
    }
  }
  s = cap(s);
  if (!/[.!?]$/.test(s)) s += /^(what|where|when|who|why|how|do|does|did|is|are|can|could|would|will|have|has)\b/i.test(s) ? "?" : ".";

  let natural: string | null = null;
  let matchNote = "";
  if (opts.expected?.length) {
    const { score, target } = bestMatch(s, opts.expected);
    if (score >= 0.999) matchNote = "Câu của bạn khớp với đáp án mẫu.";
    else if (score >= 0.6) {
      natural = target;
      matchNote = `Câu mẫu tham khảo: "${target}".`;
    } else {
      natural = target;
      matchNote = `Câu của bạn khác khá nhiều so với câu mẫu. Gợi ý: "${target}".`;
    }
  }

  const n = normalize(s);
  const conveyed = words.length >= 2 || n.length > 3;
  if (errors.length === 0) {
    return {
      conveyed,
      praiseVi: opts.expected?.length && natural ? "Câu của bạn không có lỗi quen thuộc nào." : "Tốt lắm! Không phát hiện lỗi thường gặp nào.",
      corrected: s,
      explanationVi: [matchNote, "Lưu ý: chế độ cơ bản chỉ kiểm tra các lỗi phổ biến của người Việt. Kết nối gia sư AI để được nhận xét đầy đủ."].filter(Boolean).join(" "),
      natural,
      errors: [],
      followUp: natural ? "Hãy nói to câu mẫu một lần, rồi tự tạo một câu tương tự." : "Hãy tự tạo một câu tương tự với chủ đề khác.",
      source: "rules",
    };
  }
  return {
    conveyed,
    praiseVi: PRAISE[original.length % PRAISE.length],
    corrected: s,
    explanationVi: [errors.map((e) => e.explainVi).join(" "), matchNote].filter(Boolean).join(" "),
    natural,
    errors,
    followUp: "Hãy nói lại câu đúng. Bây giờ hãy tự tạo một câu tương tự.",
    source: "rules",
  };
}
