// Lập kế hoạch buổi học theo thời lượng người học chọn (15/30/45/60 phút).
export type StepId = "review" | "vocab" | "pron" | "grammar" | "listening" | "speaking" | "conversation" | "quiz";

export const STEP_VI: Record<StepId, string> = {
  review: "Ôn tập kiến thức cũ",
  vocab: "Từ vựng & cụm từ mới",
  pron: "Luyện phát âm",
  grammar: "Mẫu câu & ngữ pháp",
  listening: "Luyện nghe",
  speaking: "Luyện nói & phản xạ",
  conversation: "Hội thoại thực tế với AI",
  quiz: "Kiểm tra cuối buổi",
};

export interface PlanStep {
  id: StepId;
  minutes: number;
  count: number; // số mục (từ, câu nghe, câu phản xạ...) trong bước
  part: 1 | 2; // ở chế độ 15 phút, bài học chia làm 2 buổi
}

export interface SessionPlan {
  minutes: 15 | 30 | 45 | 60;
  parts: 1 | 2;
  steps: PlanStep[];
  noteVi: string;
}

export function planSession(minutes: 15 | 30 | 45 | 60, vocabTotal = 10): SessionPlan {
  const v = (n: number) => Math.min(vocabTotal, n);
  if (minutes === 60)
    return {
      minutes,
      parts: 1,
      steps: [
        { id: "review", minutes: 5, count: 10, part: 1 },
        { id: "vocab", minutes: 10, count: v(12), part: 1 },
        { id: "pron", minutes: 5, count: 6, part: 1 },
        { id: "grammar", minutes: 5, count: 4, part: 1 },
        { id: "listening", minutes: 10, count: 3, part: 1 },
        { id: "speaking", minutes: 10, count: 7, part: 1 },
        { id: "conversation", minutes: 10, count: 6, part: 1 },
        { id: "quiz", minutes: 5, count: 8, part: 1 },
      ],
      noteVi: "Buổi học đầy đủ 60 phút theo đúng cấu trúc 8 bước.",
    };
  if (minutes === 45)
    return {
      minutes,
      parts: 1,
      steps: [
        { id: "review", minutes: 4, count: 8, part: 1 },
        { id: "vocab", minutes: 8, count: v(10), part: 1 },
        { id: "pron", minutes: 4, count: 5, part: 1 },
        { id: "grammar", minutes: 5, count: 4, part: 1 },
        { id: "listening", minutes: 8, count: 3, part: 1 },
        { id: "speaking", minutes: 8, count: 6, part: 1 },
        { id: "conversation", minutes: 5, count: 4, part: 1 },
        { id: "quiz", minutes: 3, count: 6, part: 1 },
      ],
      noteVi: "Rút ngắn mỗi bước; hội thoại AI còn 5 phút.",
    };
  if (minutes === 30)
    return {
      minutes,
      parts: 1,
      steps: [
        { id: "review", minutes: 3, count: 6, part: 1 },
        { id: "vocab", minutes: 6, count: v(8), part: 1 },
        { id: "pron", minutes: 3, count: 4, part: 1 },
        { id: "grammar", minutes: 4, count: 3, part: 1 },
        { id: "listening", minutes: 5, count: 2, part: 1 },
        { id: "speaking", minutes: 6, count: 5, part: 1 },
        { id: "quiz", minutes: 3, count: 5, part: 1 },
      ],
      noteVi: "Bỏ phần hội thoại AI (có thể học thêm ở màn hình Gia sư AI). Học tối thiểu 8 từ trọng tâm.",
    };
  return {
    minutes,
    parts: 2,
    steps: [
      { id: "review", minutes: 2, count: 5, part: 1 },
      { id: "vocab", minutes: 6, count: v(10), part: 1 },
      { id: "pron", minutes: 3, count: 4, part: 1 },
      { id: "grammar", minutes: 4, count: 3, part: 1 },
      { id: "listening", minutes: 5, count: 3, part: 2 },
      { id: "speaking", minutes: 6, count: 5, part: 2 },
      { id: "quiz", minutes: 4, count: 6, part: 2 },
    ],
    noteVi: "Chế độ 15 phút: mỗi bài học được chia thành 2 buổi (Phần 1: từ vựng – phát âm – ngữ pháp; Phần 2: nghe – nói – kiểm tra). Khóa học sẽ kéo dài hơn 150 ngày, nhưng chắc chắn hơn.",
  };
}

/** Tỉ lệ đạt tối thiểu của bài kiểm tra cuối buổi để coi là đã thành thạo */
export const MASTERY_THRESHOLD = 70;
