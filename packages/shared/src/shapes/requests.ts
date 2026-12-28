import * as z from 'zod';

import {
    LONGEST_EMAIL,
    LONGEST_FORM_NAME,
    LONGEST_FORM_TEXT,
} from '../values/lengths.ts';
import {
    FormKind,
    RequestAction,
    RequestBox,
    SignupState,
} from '../values/requests.ts';
import { Id, Moment } from './basics.ts';
import { NamedPerson } from './staff.ts';

const DATE_AS_TYPED = /^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;

const email = z.string().trim().max(LONGEST_EMAIL).pipe(z.email());
const name = z.string().trim().min(1).max(LONGEST_FORM_NAME);

export const CateringAnswers = z.object({
    name,
    phone: z.string().trim().min(1).max(50),
    date: z.string().trim().regex(DATE_AS_TYPED),
    people: z.coerce.number().int().positive(),
    wishes: z.string().trim().max(LONGEST_FORM_TEXT),
});
export type CateringAnswers = z.infer<typeof CateringAnswers>;

export const ContactAnswers = z.object({
    name,
    email,
    message: z.string().trim().min(1).max(LONGEST_FORM_TEXT),
});
export type ContactAnswers = z.infer<typeof ContactAnswers>;

export const NewsletterAnswers = z.object({ email });
export type NewsletterAnswers = z.infer<typeof NewsletterAnswers>;

const sent = {
    page: z.string().max(2000),
    trap: z.string().max(1000),
    proof: z.string().max(10_000).nullable(),
};

export const RequestInput = z.discriminatedUnion('form', [
    z.object({
        form: z.literal(FormKind.Catering),
        answers: CateringAnswers,
        ...sent,
    }),
    z.object({
        form: z.literal(FormKind.Contact),
        answers: ContactAnswers,
        ...sent,
    }),
    z.object({
        form: z.literal(FormKind.Newsletter),
        answers: NewsletterAnswers,
        ...sent,
    }),
]);
export type RequestInput = z.infer<typeof RequestInput>;

export const RequestForStaff = z.object({
    id: Id,
    form: z.enum(FormKind),
    box: z.enum(RequestBox),
    read: z.boolean(),
    closedAt: Moment.nullable(),
    assignedTo: NamedPerson.nullable(),
    revision: z.int().positive(),
    name: z.string(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    answers: z.array(z.object({ label: z.string(), value: z.string() })),
    page: z.string(),
    sentAt: Moment,
    signup: z.enum(SignupState).nullable(),
    possibleActions: z.array(z.enum(RequestAction)),
    history: z.array(
        z.object({
            action: z.enum(RequestAction).nullable(),
            text: z.string(),
            person: NamedPerson.nullable(),
            at: Moment,
        }),
    ),
});
export type RequestForStaff = z.infer<typeof RequestForStaff>;
