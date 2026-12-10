import type { Item, Source } from "@/lib/types";

/** Realistic demo data with dates relative to today, so the demo always looks "live". */
export function sampleData(): { items: Item[]; sources: Source[] } {
  const now = new Date();
  const day = (offset: number, time?: string) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return time ? `${ymd}T${time}` : ymd;
  };
  const created = now.toISOString();
  const src = (id: string, type: Source["type"], title: string, content: string): Source => ({
    id, type, title, content, summary: null, fileName: type === "pdf" ? `${title}.pdf` : null, createdAt: created,
  });

  const sources: Source[] = [
    src("s-exam", "email", "University exam cell", "Dear Student,\n\nStudents must pay the examination fee before the deadline to receive their hall ticket. The examination form must also be submitted through the student portal.\n\nRegards,\nExamination Cell"),
    src("s-power", "email", "Electricity board", "Your electricity bill of ₹1,840 is overdue. Please pay immediately to avoid disconnection."),
    src("s-prof", "email", "Prof. Mehta", "Hi, could you send me the updated project report and let me know when you can present? Please reply by Tuesday."),
    src("s-dentist", "message", "SMS from clinic", "Reminder: your dentist check-up is today at 6:30 PM. Reply C to confirm."),
    src("s-aman", "message", "WhatsApp · Aman", "Aman: bro can you send the DBMS notes?\nYou: haan I'll send you the notes by Friday pakka"),
    src("s-job1", "email", "Careers team", "Thank you for applying. We have received your application for Backend Intern and will be in touch."),
    src("s-job2", "email", "Recruiter", "Congratulations! You have been shortlisted. Your online assessment for the Frontend Intern role is scheduled for Saturday at 10:00 AM."),
    src("s-job3", "email", "HR team", "We are delighted to extend you an offer for the SDE Intern position."),
    src("s-job4", "email", "Talent team", "Thanks for applying to the Product Intern role. We'll review your profile."),
    src("s-rent", "pdf", "rental_agreement", "The monthly rent of ₹12,000 shall be paid on or before the 5th of every month."),
    src("s-note", "note", "Hostel note", "Send passport photo to hostel office today."),
    src("s-schol", "email", "Scholarship cell", "Scholarship renewal documents must be submitted by Monday."),
  ];

  const it = (id: string, p: Partial<Item> & Pick<Item, "kind" | "title">): Item => ({
    due: null, hasTime: false, confidence: "high", sourceQuote: "", note: null, amount: null, company: null,
    role: null, jobStage: null, status: "active", sourceId: null, createdAt: created, completedAt: null, id, ...p,
  });

  const items: Item[] = [
    // Waiting for review (what the AI just found)
    it("r1", { kind: "deadline", title: "Pay semester exam fee", due: day(36), status: "suggested", sourceId: "s-exam", sourceQuote: "Students must pay the examination fee before the deadline to receive their hall ticket." }),
    it("r2", { kind: "promise", title: "Send Aman the DBMS notes", due: day(((5 - now.getDay() + 7) % 7) || 7), confidence: "low", note: "“by Friday” read as this coming Friday", status: "suggested", sourceId: "s-aman", sourceQuote: "haan I'll send you the notes by Friday pakka" }),
    it("r3", { kind: "job", title: "Applied: Backend Intern", company: "[Company A]", role: "Backend Intern", jobStage: "applied", due: day(10), note: "Follow-up reminder in 10 days", status: "suggested", sourceId: "s-job1", sourceQuote: "We have received your application for Backend Intern and will be in touch." }),
    // Overdue
    it("o1", { kind: "bill", title: "Pay electricity bill", amount: "₹1,840", due: day(-2), sourceId: "s-power", sourceQuote: "Your electricity bill of ₹1,840 is overdue." }),
    it("o2", { kind: "reply", title: "Reply to Prof. Mehta about project report", due: day(-1), sourceId: "s-prof", sourceQuote: "Please reply by Tuesday." }),
    // Today
    it("t1", { kind: "deadline", title: "Submit university examination form", due: day(0, "23:59"), hasTime: true, sourceId: "s-exam", sourceQuote: "The examination form must also be submitted through the student portal." }),
    it("t2", { kind: "appointment", title: "Dentist check-up", due: day(0, "18:30"), hasTime: true, sourceId: "s-dentist", sourceQuote: "Reminder: your dentist check-up is today at 6:30 PM." }),
    it("t3", { kind: "task", title: "Send passport photo to hostel office", due: day(0), sourceId: "s-note", sourceQuote: "Send passport photo to hostel office today." }),
    // This week
    it("w1", { kind: "job", title: "Online assessment: Frontend Intern", company: "[Company B]", role: "Frontend Intern", jobStage: "assessment", due: day(2, "10:00"), hasTime: true, sourceId: "s-job2", sourceQuote: "Your online assessment for the Frontend Intern role is scheduled for Saturday at 10:00 AM." }),
    it("w2", { kind: "deadline", title: "Submit scholarship renewal documents", due: day(4), sourceId: "s-schol", sourceQuote: "Scholarship renewal documents must be submitted by Monday." }),
    it("w3", { kind: "bill", title: "Pay monthly rent", amount: "₹12,000", due: day(6), sourceId: "s-rent", sourceQuote: "The monthly rent of ₹12,000 shall be paid on or before the 5th of every month." }),
    // Job board extras
    it("j1", { kind: "job", title: "Offer: SDE Intern", company: "[Company C]", role: "SDE Intern", jobStage: "offer", sourceId: "s-job3", sourceQuote: "We are delighted to extend you an offer for the SDE Intern position." }),
    it("j2", { kind: "job", title: "Applied: Product Intern", company: "[Company D]", role: "Product Intern", jobStage: "applied", due: day(-4), note: "No reply in 14 days. Follow up?", sourceId: "s-job4", sourceQuote: "Thanks for applying to the Product Intern role." }),
    // Done
    it("d1", { kind: "task", title: "Renew library card", status: "done", completedAt: created }),
  ];
  return { items, sources };
}
