// Nội dung đã mở khóa (các ngày người học đã học tới) dùng cho các màn hình luyện tập tự do.
import { getDay, LESSON_DAYS } from "@shared/curriculum/index";
import { nextDay } from "@shared/logic/adaptive";
import type { DayPlan, DayProgress } from "@shared/types";

export function learnedLessons(progress: Record<number, DayProgress>, startDay: number): DayPlan[] {
  const upTo = Math.max(nextDay(Object.values(progress), startDay), startDay);
  const days = LESSON_DAYS.filter((d) => d <= upTo);
  return (days.length ? days : [1]).map((d) => getDay(d)!);
}
