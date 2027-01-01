import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarClock, Copy, ExternalLink, MessageCircle, Phone, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appointmentFollowUpMessage, applicationFollowUpMessage } from "@/lib/candidate-followup";
import { candidateFormFieldSchema, type CandidateFormField } from "@/lib/candidate-forms";
import { type Rec } from "@/lib/recruit.functions";
import { whatsappLink } from "@/lib/recruit";
import { saveApplicantForm } from "@/lib/hr-candidate-forms.functions";
import { z } from "zod";
import {
  getCandidateFollowUp,
  recordCandidateContact,
  saveCandidateAppointment,
} from "@/lib/hr-candidate-followup.functions";

type Event = {
  id: string;
  kind: "screening" | "employer_interview" | "follow_up";
  scheduled_at: string;
  location: string | null;
  preparation: string | null;
  outcome: string;
  notes: string | null;
  client_id: string | null;
  member_id: string | null;
};
type Contact = {
  id: string;
  method: string;
  outcome: string;
  notes: string;
  contacted_at: string;
};
type FollowUpData = {
  contacts: Contact[];
  events: Event[];
  members: { id: string; name: string }[];
  forms: ApplicantForm[];
};
type ApplicantForm = {
  id: string;
  candidate_id: string;
  hiring_event_id: string;
  title: string;
  description: string;
  fields: CandidateFormField[];
  token: string;
  created_at: string;
  submitted_at: string | null;
  is_open: boolean;
  answers: Record<string, string> | null;
};
type FormDraft = {
  id?: string;
  candidate_id: string;
  hiring_event_id: string;
  title: string;
  description: string;
  fields: CandidateFormField[];
};

const input = "mt-1 h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const box = "rounded-lg border border-shop-line bg-shop-soft p-3";
const localInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const display = (value: string) => value.replace(/_/g, " ");

export function CandidateFollowUp({
  candidate,
  agency,
  clients,
  jobs,
}: {
  candidate: Rec;
  agency: string;
  clients: Rec[];
  jobs: Rec[];
}) {
  const queryClient = useQueryClient();
  const get = useServerFn(getCandidateFollowUp);
  const log = useServerFn(recordCandidateContact);
  const save = useServerFn(saveCandidateAppointment);
  const saveForm = useServerFn(saveApplicantForm);
  const [appointment, setAppointment] = useState<Event | null | undefined>(undefined);
  const [formDraft, setFormDraft] = useState<FormDraft | null>(null);
  const contactForm = useRef<HTMLFormElement>(null);
  const query = useQuery({
    queryKey: ["candidate-follow-up", candidate.id],
    queryFn: async (): Promise<FollowUpData> => {
      const result = await get({ data: { candidate_id: candidate.id } });
      return {
        ...result,
        events: result.events.map((event) => ({
          ...event,
          kind: z.enum(["screening", "employer_interview", "follow_up"]).parse(event.kind),
        })),
        forms: result.forms.map((form) => ({
          ...form,
          fields: z.array(candidateFormFieldSchema).parse(form.fields),
          answers:
            form.answers === null ? null : z.record(z.string(), z.string()).parse(form.answers),
        })),
      };
    },
    retry: false,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["candidate-follow-up", candidate.id] });
  const logMutation = useMutation({
    mutationFn: log,
    onSuccess: async () => {
      await refresh();
      contactForm.current?.reset();
      toast.success("Contact recorded.");
    },
    onError: (error) => toast.error(error.message),
  });
  const appointmentMutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await refresh();
      setAppointment(undefined);
      toast.success("Appointment saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const formMutation = useMutation({
    mutationFn: saveForm,
    onSuccess: async () => {
      await refresh();
      setFormDraft(null);
      toast.success("Applicant form saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const job = jobs.find((item) => item.id === candidate.job_id);
  const clientsById = new Map(clients.map((item) => [item.id, item]));
  const data = query.data;
  const publicFormLink = (form: ApplicantForm) =>
    `${window.location.origin}/candidate-form/${form.token}`;
  const startForm = (event: Event, form?: ApplicantForm) =>
    setFormDraft(
      form
        ? {
            id: form.id,
            candidate_id: candidate.id,
            hiring_event_id: event.id,
            title: form.title,
            description: form.description,
            fields: form.fields,
          }
        : {
            candidate_id: candidate.id,
            hiring_event_id: event.id,
            title: `Appointment follow-up for ${String(candidate.name)}`,
            description: "Please complete these questions before or after your appointment.",
            fields: [
              {
                id: "attendance",
                label: "Can you attend this appointment?",
                type: "select",
                required: true,
                options: ["Yes, I will attend", "Please contact me to reschedule"],
              },
              {
                id: "contact_confirmed",
                label: "Is this the best number to reach you?",
                type: "select",
                required: true,
                options: ["Yes", "No"],
              },
              {
                id: "additional_information",
                label: "Additional information for the recruitment team",
                type: "textarea",
                required: false,
              },
            ],
          },
    );
  const addQuestion = () => {
    setFormDraft((current) =>
      current
        ? {
            ...current,
            fields: [
              ...current.fields,
              {
                id: `q_${crypto.randomUUID().replace(/-/g, "")}`,
                label: "New question",
                type: "text",
                required: false,
              },
            ],
          }
        : current,
    );
  };
  const updateQuestion = (index: number, patch: Partial<CandidateFormField>) => {
    setFormDraft((current) =>
      current
        ? {
            ...current,
            fields: current.fields.map((field, i) =>
              i === index ? { ...field, ...patch } : field,
            ),
          }
        : current,
    );
  };
  const messageFor = (event: Event) =>
    appointmentFollowUpMessage({
      candidateName: String(candidate.name),
      agencyName: agency || "our recruitment team",
      kind: event.kind,
      scheduledAt: event.scheduled_at,
      location: event.location,
      preparation: event.preparation,
    });

  return (
    <section
      aria-label="Customer follow-up"
      className="my-4 space-y-3 rounded-lg border border-shop-line p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold">Customer follow-up</h4>
          <p className="mt-1 text-xs text-shop-muted">
            Confirm the application, log each contact, and arrange screening.
          </p>
        </div>
        <Button size="sm" onClick={() => setAppointment(null)}>
          <CalendarClock className="size-4" /> Schedule screening
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {candidate.phone && (
          <Button asChild size="sm" variant="outline">
            <a href={`tel:${String(candidate.phone).replace(/[^\d+]/g, "")}`}>
              <Phone className="size-4" /> Call applicant
            </a>
          </Button>
        )}
        <Button asChild size="sm" variant="outline">
          <a
            href={whatsappLink(
              candidate.phone,
              applicationFollowUpMessage(
                String(candidate.name),
                agency || "our recruitment team",
                job?.title,
              ),
            )}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="size-4" /> Open WhatsApp draft
          </a>
        </Button>
      </div>
      <p className="text-xs text-shop-muted">
        WhatsApp opens a draft for staff to review and send. Nothing is sent automatically.
      </p>

      <form
        ref={contactForm}
        className="grid gap-2 rounded-md border border-shop-line p-3 sm:grid-cols-[1fr_1fr_2fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          logMutation.mutate({
            data: {
              candidate_id: candidate.id,
              method: String(form.get("method")) as "call" | "whatsapp" | "in_person" | "other",
              outcome: String(form.get("outcome")) as
                "confirmed" | "no_answer" | "callback" | "info_sent" | "not_interested" | "other",
              notes: String(form.get("notes") ?? "").trim(),
            },
          });
        }}
      >
        <label className="text-xs font-semibold">
          Contact method
          <select name="method" className={input}>
            <option value="call">Phone call</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="in_person">In person</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="text-xs font-semibold">
          Result
          <select name="outcome" className={input}>
            <option value="confirmed">Application confirmed</option>
            <option value="no_answer">No answer</option>
            <option value="callback">Call back requested</option>
            <option value="info_sent">Information sent</option>
            <option value="not_interested">Not interested</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="text-xs font-semibold">
          Notes
          <input
            name="notes"
            maxLength={2000}
            className={input}
            placeholder="What was discussed or agreed?"
          />
        </label>
        <Button className="self-end" size="sm" type="submit" disabled={logMutation.isPending}>
          {logMutation.isPending ? "Saving…" : "Record contact"}
        </Button>
      </form>

      {query.isLoading && <p className="text-sm text-shop-muted">Loading contact history…</p>}
      {query.error && (
        <p role="alert" className="text-sm text-destructive">
          {query.error.message}
        </p>
      )}

      {!!data?.events.length && (
        <div className="space-y-2">
          <h5 className="text-xs font-semibold uppercase tracking-wide text-shop-muted">
            Screening appointments
          </h5>
          {data.events.map((event) => {
            const client = event.client_id ? clientsById.get(event.client_id) : undefined;
            const recruiter = data.members.find((member) => member.id === event.member_id);
            return (
              <article key={event.id} className={box}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold capitalize">{display(event.kind)}</p>
                    <p className="mt-1 text-sm">{new Date(event.scheduled_at).toLocaleString()}</p>
                    <p className="mt-1 text-xs text-shop-muted">
                      {client?.name ?? "Agency screening"} · {recruiter?.name ?? "Unassigned"}
                    </p>
                  </div>
                  <span className="rounded-full border border-shop-line px-2 py-1 text-xs capitalize">
                    {display(event.outcome)}
                  </span>
                </div>
                {event.location && (
                  <p className="mt-2 break-words text-sm">Location: {event.location}</p>
                )}
                {event.preparation && (
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    Please bring / prepare: {event.preparation}
                  </p>
                )}
                {event.notes && (
                  <p className="mt-2 whitespace-pre-wrap border-t border-shop-line pt-2 text-xs text-shop-muted">
                    Staff notes: {event.notes}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={whatsappLink(candidate.phone, messageFor(event))}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle className="size-4" /> Send appointment on WhatsApp
                    </a>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAppointment(event)}>
                    Update appointment
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => startForm(event)}>
                    <Plus className="size-4" /> Create applicant form
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!!data?.forms.length && (
        <div className="space-y-2">
          <h5 className="text-xs font-semibold uppercase tracking-wide text-shop-muted">
            Forms linked to this applicant
          </h5>
          {data.forms.map((form) => {
            const event = data.events.find((item) => item.id === form.hiring_event_id);
            const url = publicFormLink(form);
            return (
              <article key={form.id} className={box}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{form.title}</p>
                    <p className="mt-1 text-xs text-shop-muted">
                      {event
                        ? `${display(event.kind)} · ${new Date(event.scheduled_at).toLocaleString()}`
                        : "Appointment"}
                      {" · "}
                      {form.submitted_at
                        ? "Submitted"
                        : form.is_open
                          ? "Waiting for applicant"
                          : "Closed"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(url)
                          .then(() => toast.success("Applicant form link copied."))
                          .catch(() =>
                            toast.error("Could not copy the link. Copy it from the address field."),
                          )
                      }
                    >
                      <Copy className="size-4" /> Copy link
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={whatsappLink(
                          candidate.phone,
                          `Hello ${String(candidate.name)}, please complete this form for your appointment: ${url}`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle className="size-4" /> WhatsApp
                      </a>
                    </Button>
                    {event && !form.submitted_at && (
                      <Button size="sm" variant="outline" onClick={() => startForm(event, form)}>
                        Edit questions
                      </Button>
                    )}
                    <Button asChild size="sm" variant="ghost">
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Open applicant form"
                      >
                        <ExternalLink className="size-4" />
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="mt-2 break-all rounded border border-shop-line bg-shop-surface px-2 py-1 font-mono text-xs">
                  {url}
                </div>
                {!!form.submitted_at && form.answers && (
                  <dl className="mt-3 grid gap-2 border-t border-shop-line pt-3 sm:grid-cols-2">
                    {form.fields.map((field) => (
                      <div key={field.id}>
                        <dt className="text-xs font-semibold text-shop-muted">{field.label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words text-sm">
                          {form.answers?.[field.id] || "No answer"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!!data?.contacts.length && (
        <div className="space-y-2">
          <h5 className="text-xs font-semibold uppercase tracking-wide text-shop-muted">
            Contact history
          </h5>
          {data.contacts.map((contact) => (
            <article key={contact.id} className={box}>
              <p className="text-sm font-semibold capitalize">
                {display(contact.method)} · {display(contact.outcome)}
              </p>
              <p className="mt-1 text-xs text-shop-muted">
                {new Date(contact.contacted_at).toLocaleString()}
              </p>
              {contact.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{contact.notes}</p>}
            </article>
          ))}
        </div>
      )}

      {!query.isLoading && !query.error && !data?.events.length && !data?.contacts.length && (
        <p className="rounded-md border border-dashed border-shop-line p-3 text-center text-sm text-shop-muted">
          No calls, messages, or screening appointments recorded yet.
        </p>
      )}

      {appointment !== undefined && (
        <div
          role="dialog"
          aria-label={
            appointment ? "Update screening appointment" : "Schedule screening appointment"
          }
          className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-3"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-shop-line bg-shop-surface p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h5 className="font-shop-display text-lg font-bold">
                {appointment ? "Update appointment" : "Schedule screening appointment"}
              </h5>
              <Button variant="ghost" type="button" onClick={() => setAppointment(undefined)}>
                Close
              </Button>
            </div>
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const scheduled = String(form.get("scheduled_at") ?? "");
                appointmentMutation.mutate({
                  data: {
                    ...(appointment ? { id: appointment.id } : {}),
                    candidate_id: candidate.id,
                    client_id: String(form.get("client_id") ?? "") || null,
                    member_id: String(form.get("member_id") ?? "") || null,
                    kind: String(form.get("kind")) as
                      "screening" | "employer_interview" | "follow_up",
                    scheduled_at: new Date(scheduled).toISOString(),
                    location: String(form.get("location") ?? "").trim(),
                    preparation: String(form.get("preparation") ?? "").trim(),
                    outcome: String(form.get("outcome")) as
                      | "scheduled"
                      | "attended"
                      | "passed"
                      | "not_suitable"
                      | "hired"
                      | "no_show"
                      | "reschedule",
                    notes: String(form.get("staff_notes") ?? "").trim(),
                  },
                });
              }}
            >
              <label className="text-xs font-semibold">
                Appointment type
                <select
                  name="kind"
                  className={input}
                  defaultValue={appointment?.kind ?? "screening"}
                >
                  <option value="screening">Agency screening</option>
                  <option value="employer_interview">Employer interview</option>
                  <option value="follow_up">Follow-up</option>
                </select>
              </label>
              <label className="text-xs font-semibold">
                Date and time
                <input
                  required
                  name="scheduled_at"
                  type="datetime-local"
                  className={input}
                  defaultValue={
                    appointment
                      ? localInput(new Date(appointment.scheduled_at))
                      : localInput(new Date(Date.now() + 86_400_000))
                  }
                />
              </label>
              <label className="text-xs font-semibold">
                Hiring company
                <select
                  name="client_id"
                  className={input}
                  defaultValue={appointment?.client_id ?? job?.client_id ?? ""}
                >
                  <option value="">Agency screening / no company</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold">
                Assigned recruiter
                <select
                  name="member_id"
                  className={input}
                  defaultValue={appointment?.member_id ?? ""}
                >
                  <option value="">Unassigned</option>
                  {data?.members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold sm:col-span-2">
                Location or map link
                <input
                  name="location"
                  maxLength={300}
                  className={input}
                  placeholder="Office address, landmark, or Google Maps link"
                  defaultValue={appointment?.location ?? ""}
                />
              </label>
              <label className="text-xs font-semibold sm:col-span-2">
                What the candidate should bring or prepare
                <textarea
                  name="preparation"
                  maxLength={2000}
                  className="mt-1 min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm"
                  placeholder="For example: CV, national ID, certificates, and arrive 10 minutes early."
                  defaultValue={appointment?.preparation ?? ""}
                />
              </label>
              <label className="text-xs font-semibold">
                Outcome
                <select
                  name="outcome"
                  className={input}
                  defaultValue={appointment?.outcome ?? "scheduled"}
                >
                  {["scheduled", "attended", "passed", "not_suitable", "hired", "no_show", "reschedule"].map(
                    (item) => (
                      <option key={item} value={item}>
                        {display(item)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="text-xs font-semibold sm:col-span-2">
                Internal staff notes
                <textarea
                  name="staff_notes"
                  maxLength={4000}
                  className="mt-1 min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm"
                  defaultValue={appointment?.notes ?? ""}
                />
              </label>
              <p className="text-xs text-shop-muted sm:col-span-2">
                After saving, open the WhatsApp draft to review and send the invitation yourself.
              </p>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setAppointment(undefined)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={appointmentMutation.isPending}>
                  {appointmentMutation.isPending ? "Saving…" : "Save appointment"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {formDraft && (
        <div
          role="dialog"
          aria-label="Applicant form builder"
          className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-3"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-shop-line bg-shop-surface p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h5 className="font-shop-display text-lg font-bold">
                {formDraft.id ? "Edit applicant form" : "Create applicant form"}
              </h5>
              <Button variant="ghost" type="button" onClick={() => setFormDraft(null)}>
                Close
              </Button>
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-semibold">
                Form title
                <input
                  className={input}
                  maxLength={150}
                  value={formDraft.title}
                  onChange={(event) =>
                    setFormDraft({ ...formDraft, title: event.currentTarget.value })
                  }
                />
              </label>
              <label className="block text-xs font-semibold">
                Instructions for the applicant
                <textarea
                  className="mt-1 min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm"
                  maxLength={1000}
                  value={formDraft.description}
                  onChange={(event) =>
                    setFormDraft({ ...formDraft, description: event.currentTarget.value })
                  }
                />
              </label>
              {formDraft.fields.map((field, index) => (
                <div key={field.id} className="grid gap-2 rounded-md border border-shop-line p-3">
                  <label className="text-xs font-semibold">
                    Question
                    <input
                      className={input}
                      maxLength={120}
                      value={field.label}
                      onChange={(event) =>
                        updateQuestion(index, { label: event.currentTarget.value })
                      }
                    />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                    <label className="text-xs font-semibold">
                      Answer type
                      <select
                        className={input}
                        value={field.type}
                        onChange={(event) =>
                          updateQuestion(index, {
                            type: event.currentTarget.value as CandidateFormField["type"],
                            options:
                              event.currentTarget.value === "select" ? ["Yes", "No"] : undefined,
                          })
                        }
                      >
                        <option value="text">Short answer</option>
                        <option value="textarea">Long answer</option>
                        <option value="email">Email</option>
                        <option value="phone">Phone</option>
                        <option value="number">Number</option>
                        <option value="date">Date</option>
                        <option value="select">Choice list</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(event) =>
                          updateQuestion(index, { required: event.currentTarget.checked })
                        }
                      />
                      Required
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${field.label}`}
                      onClick={() =>
                        setFormDraft({
                          ...formDraft,
                          fields: formDraft.fields.filter((_, i) => i !== index),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  {field.type === "select" && (
                    <label className="text-xs font-semibold">
                      Choices (separate with commas)
                      <input
                        className={input}
                        value={(field.options ?? []).join(", ")}
                        onChange={(event) =>
                          updateQuestion(index, {
                            options: event.currentTarget.value
                              .split(",")
                              .map((option) => option.trim())
                              .filter(Boolean),
                          })
                        }
                      />
                    </label>
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                disabled={formDraft.fields.length >= 30}
                onClick={addQuestion}
              >
                <Plus className="size-4" /> Add question
              </Button>
              <p className="text-xs text-shop-muted">
                This form belongs to {String(candidate.name)} and this appointment. Responses appear
                in this candidate record.
              </p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setFormDraft(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={
                    formMutation.isPending || !formDraft.title.trim() || !formDraft.fields.length
                  }
                  onClick={() => formMutation.mutate({ data: formDraft })}
                >
                  {formMutation.isPending ? "Saving…" : "Save applicant form"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
