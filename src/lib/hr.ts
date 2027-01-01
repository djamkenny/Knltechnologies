export const hrPresets = {
  recruiter: [
    { key: "screen", title: "Screen new applicants", text: "Review every new applicant for the assigned job. Call each one, check skills and availability, then move them to Screening, Interview or Not suitable with a short note." },
    { key: "interview", title: "Schedule interviews", text: "Contact shortlisted candidates, agree an interview time with the client, and record the date and outcome in the candidate's notes." },
    { key: "source", title: "Source candidates", text: "Find at least 10 suitable candidates for the assigned job (referrals, social media, job boards). Add each to the pipeline with their source." },
    { key: "post", title: "Post job advert", text: "Share the job's application form link on WhatsApp groups and social media pages. Submit the links of where it was posted." },
    { key: "client", title: "Follow up client", text: "Call the client, confirm their staffing needs and feedback on candidates sent, and record any new job orders." },
  ],
  employee: [
    { key: "report", title: "Daily work report", text: "Write a short report of what you did today, any issues, and what you'll do next." },
    { key: "timesheet", title: "Weekly timesheet", text: "Submit the days and hours you worked this week, signed off by your supervisor if required." },
    { key: "docs", title: "Submit documents", text: "Upload or link your ID, certificates and any documents the agency needs for your file." },
    { key: "training", title: "Complete training", text: "Complete the assigned training and submit proof of completion." },
  ],
} as const;
export type HrRole = "owner" | "recruiter" | "employee";
export const hrStatus: Record<string, string> = { todo: "To do", in_progress: "In progress", submitted: "Waiting review", approved: "Approved", returned: "Needs changes" };
export const hrRecordTypes = [
  { key: "general", label: "General work" }, { key: "candidates", label: "Candidate" }, { key: "clients", label: "Hiring company" },
  { key: "jobs", label: "Job order" }, { key: "employees", label: "Employee" }, { key: "forms", label: "Form" }, { key: "documents", label: "Document" },
] as const;
export type HrRecordType = (typeof hrRecordTypes)[number]["key"];

/** Pages the agency owner can switch on per team member; "My tasks" and "Delivered work" are always on. */
export const hrMemberFeatures = [
  { key: "records", label: "Recruitment records" },
  { key: "hiring", label: "Hiring desk" },
  { key: "documents", label: "Documents" },
  { key: "fees", label: "Salary fees" },
  { key: "candidates", label: "Candidates" },
  { key: "rclients", label: "Clients & Job Orders" },
  { key: "workforce", label: "Employees" },
  { key: "forms", label: "Forms" },
  { key: "placement", label: "My placement" },
  { key: "marketing", label: "Marketing Kit" },
  { key: "messaging", label: "Messaging" },
  { key: "reports", label: "Reports" },
  { key: "payroll", label: "Payroll" },
] as const;
export type HrFeature = (typeof hrMemberFeatures)[number]["key"];
export const hrDefaultFeatures: Record<"recruiter" | "employee", HrFeature[]> = {
  recruiter: ["hiring", "documents", "records", "candidates", "rclients", "forms", "marketing", "messaging"],
  employee: ["placement"],
};
/** A member's pages: their saved choice, or the role's defaults when never set. */
export function memberFeatures(role: "recruiter" | "employee", saved: string[] | null | undefined): HrFeature[] {
  const keys = hrMemberFeatures.map((f) => f.key as string);
  return (saved ?? hrDefaultFeatures[role]).filter((k): k is HrFeature => keys.includes(k));
}
export function memberHasFeature(
  role: "recruiter" | "employee",
  saved: string[] | null | undefined,
  feature: HrFeature,
): boolean {
  return memberFeatures(role, saved).includes(feature);
}
