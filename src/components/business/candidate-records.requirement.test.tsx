// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RecruitView } from './recruit-views';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/hr-matching.functions', () => ({ setAutoScreening: vi.fn(), autoScreenApplication: vi.fn() }));
vi.mock('@/lib/recruit.functions', () => ({ getRecruitData: vi.fn(), saveRecruit: vi.fn(), deleteRecruit: vi.fn(), hireCandidate: vi.fn() }));
vi.mock('@/lib/hr-operations.functions', () => ({ getApplicationDocuments: vi.fn(async () => [{ name: 'Alex CV.pdf', url: 'https://files.example/cv?download=Alex%20CV.pdf' }]), listAgencyDocuments: vi.fn(async () => []) }));
vi.mock('@/lib/hr.functions', () => ({ getHrHome: vi.fn(), saveHrTask: vi.fn() }));
vi.mock("@/lib/hr-addons.functions", () => ({ getHrAddons: vi.fn(async () => ({ owner: true, active: {} })), buyHrAddon: vi.fn(), verifyHrAddon: vi.fn() }));
vi.mock("@/lib/hr-shortlist.functions", () => ({ getCandidateFiles: vi.fn(async () => []), setCandidateStage: vi.fn(), screenCandidates: vi.fn(), shortlistTop: vi.fn(), createShortlist: vi.fn(), listShortlists: vi.fn(async () => []), deleteShortlist: vi.fn(), getScreeningGuide: vi.fn(async () => ({ owner: true, rules: "", documents: [] })), saveScreeningRules: vi.fn(), uploadScreeningGuide: vi.fn(), deleteScreeningGuide: vi.fn() }));
afterEach(cleanup);
function open(m: 'candidates' | 'forms' = 'candidates') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(['recruit'], {
    clients: [], jobs: [], employees: [],
    candidates: [{ id: 'candidate-one', name: 'Alex Applicant', stage: 'screening', source: 'Online form', response_id: 'response-one', created_at: '2026-12-12T10:00:00Z' }],
    forms: [{ id: 'form-one', title: 'Original application', fields: [{ id: 'name', label: 'Full name' }, { id: 'experience', label: 'Experience' }] }],
    responses: [{ id: 'response-one', form_id: 'form-one', created_at: '2026-12-12T10:00:00Z', answers: { name: 'Alex Applicant', experience: 'Five years in customer service', extra: 'Available next month', cv: 'File: Alex CV.pdf' } }],
  });
  render(<QueryClientProvider client={client}><RecruitView m={m} /></QueryClientProvider>);
}
describe('Candidate records show their status and keep submitted applications read-only', () => {
  it('An agency staff member can click the uploaded CV in a candidate record to download it', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'View record for Alex Applicant' }));
    const link = await screen.findByRole('link', { name: 'Download Alex CV.pdf' });
    expect(link.getAttribute('href')).toBe('https://files.example/cv?download=Alex%20CV.pdf');
    expect(link.getAttribute('download')).toBe('Alex CV.pdf');
  });
  it('An agency staff member can download the uploaded CV from the original form response', async () => {
    open('forms');
    fireEvent.click(screen.getByRole('button', { name: 'Responses (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'View application' }));
    expect((await screen.findByRole('link', { name: 'Download Alex CV.pdf' })).getAttribute('href')).toContain('download=');
  });
  it('An agency staff member sees a candidate in a register with a status indicator instead of a stage mover', () => {
    open();
    expect(screen.getByRole('table', { name: 'Candidate register' })).toBeTruthy();
    expect(screen.getByText('Screening')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Stage for Alex Applicant' })).toBeNull();
  });
  it('An agency staff member opens a candidate and reads every original answer without edit controls', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'View record for Alex Applicant' }));
    const application = within(screen.getByRole('region', { name: 'Submitted application' }));
    expect(application.getByText('Five years in customer service')).toBeTruthy();
    expect(application.getByText('Available next month')).toBeTruthy();
    expect(application.queryByRole('textbox')).toBeNull();
    expect(application.queryByRole('button', { name: /edit|save|delete/i })).toBeNull();
  });
  it('An agency staff member opens a form response and sees the complete read-only application', () => {
    open('forms');
    fireEvent.click(screen.getByRole('button', { name: 'Responses (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'View application' }));
    const application = within(screen.getByRole('region', { name: 'Submitted application' }));
    expect(application.getByText('Available next month')).toBeTruthy();
    expect(application.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete response' })).toBeNull();
  });
});