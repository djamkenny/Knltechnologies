export type CandidateFollowUpEvent = {
  candidateName: string;
  agencyName: string;
  kind: "screening" | "employer_interview" | "follow_up";
  scheduledAt: string;
  location: string | null;
  preparation: string | null;
};

export function applicationFollowUpMessage(
  candidateName: string,
  agencyName: string,
  jobTitle?: string | null,
) {
  const job = jobTitle ? ` for ${jobTitle}` : "";
  return `Hello ${candidateName}, this is ${agencyName}. We received your application${job}. We would like to confirm your application and arrange a screening. Please reply to confirm that this is the best number to reach you on and share a convenient time for a call. Thank you.`;
}

export function appointmentFollowUpMessage(event: CandidateFollowUpEvent) {
  const appointment = event.kind.replace(/_/g, " ");
  const when = new Date(event.scheduledAt).toLocaleString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const details = [
    `Appointment: ${appointment}`,
    `Date and time: ${when}`,
    event.location?.trim() ? `Location: ${event.location.trim()}` : "",
    event.preparation?.trim() ? `Please bring / prepare: ${event.preparation.trim()}` : "",
  ].filter(Boolean);
  return `Hello ${event.candidateName}, this is ${event.agencyName}. Your appointment is scheduled.\n\n${details.join("\n")}\n\nPlease reply to confirm. If you need to reschedule, contact us as soon as possible.`;
}
