export interface ReceptiveGroup {
  phase: 1 | 2 | 3 | 4 | 5;
  topic: string;
  lines: string[]; // en|ipa|pos|vi|ví dụ|dịch ví dụ
}
