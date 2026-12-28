import type { RequestAnswer, RequestEntry } from './texts';

export const FORM_FIELD = 'form';
export const TRAP_FIELD = 'mino_website';
export const NEWSLETTER_ANCHOR = 'footer-newsletter';

export interface FormState {
    readonly answer: RequestAnswer | null;
    readonly answers: RequestEntry;
}

export const NOTHING_SENT: FormState = { answer: null, answers: {} };
