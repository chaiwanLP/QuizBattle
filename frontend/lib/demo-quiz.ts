import type { QuestionInput } from "./types";

/**
 * A small ready-made quiz so a brand-new host can try the whole flow
 * (start game -> answer -> reveal -> leaderboard) without writing questions.
 */
export const DEMO_QUIZ: {
  title: string;
  description: string;
  questions: QuestionInput[];
} = {
  title: "ควิซตัวอย่าง 3 ข้อ",
  description: "ลองเล่นเพื่อดูระบบเรียลไทม์ตั้งแต่ต้นจนจบ",
  questions: [
    {
      text: "ดาวเคราะห์ดวงใดมีขนาดใหญ่ที่สุดในระบบสุริยะ?",
      timeLimitSec: 15,
      options: [
        { text: "ดาวพฤหัสบดี", isCorrect: true },
        { text: "โลก", isCorrect: false },
        { text: "ดาวอังคาร", isCorrect: false },
        { text: "ดาวศุกร์", isCorrect: false },
      ],
    },
    {
      text: "สัตว์ชนิดใดเป็นสัตว์เลี้ยงลูกด้วยนมที่บินได้?",
      timeLimitSec: 15,
      options: [
        { text: "ค้างคาว", isCorrect: true },
        { text: "นกกระจอก", isCorrect: false },
        { text: "ผีเสื้อ", isCorrect: false },
        { text: "ปลากระเบน", isCorrect: false },
      ],
    },
    {
      text: "1 กิโลเมตรเท่ากับกี่เมตร?",
      timeLimitSec: 15,
      options: [
        { text: "1,000 เมตร", isCorrect: true },
        { text: "100 เมตร", isCorrect: false },
        { text: "10,000 เมตร", isCorrect: false },
        { text: "500 เมตร", isCorrect: false },
      ],
    },
  ],
};
