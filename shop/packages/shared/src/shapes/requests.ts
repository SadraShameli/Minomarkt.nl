import * as z from 'zod';

import {
    FormKind,
    RequestAction,
    RequestBox,
    RequestFieldKind,
    SignupState,
} from '../values/requests.ts';
import { Id, LONGEST_EMAIL, Moment } from './basics.ts';
import { NamedPerson } from './staff.ts';

export const LONGEST_FORM_NAME = 200;
export const LONGEST_FORM_TEXT = 5000;

const DATE_AS_TYPED = /^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;

export interface RequestField {
    readonly name: string;
    readonly label: string;
    readonly kind: RequestFieldKind;
    readonly required: boolean;
    readonly longest: number | null;
    readonly hint: string;
    readonly autofill: string | null;
    readonly labelHidden: boolean;
    readonly oldNumber: number;
}

export interface RequestFormFields {
    readonly title: string;
    readonly number: number;
    readonly fields: readonly RequestField[];
    readonly oldFields: readonly {
        readonly oldNumber: number;
        readonly label: string;
    }[];
}

export const RequestForms = {
    [FormKind.Catering]: {
        title: 'Cateringaanvraag',
        number: 1,
        fields: [
            {
                name: 'name',
                label: 'Naam',
                kind: RequestFieldKind.Text,
                required: true,
                longest: LONGEST_FORM_NAME,
                hint: '',
                autofill: 'name',
                labelHidden: false,
                oldNumber: 1,
            },
            {
                name: 'phone',
                label: 'Telefoon',
                kind: RequestFieldKind.Phone,
                required: true,
                longest: null,
                hint: '',
                autofill: 'tel',
                labelHidden: false,
                oldNumber: 2,
            },
            {
                name: 'date',
                label: 'Datum',
                kind: RequestFieldKind.Date,
                required: true,
                longest: null,
                hint: 'dd/mm/jjjj',
                autofill: null,
                labelHidden: false,
                oldNumber: 4,
            },
            {
                name: 'people',
                label: 'Aantal personen',
                kind: RequestFieldKind.Number,
                required: true,
                longest: null,
                hint: '',
                autofill: null,
                labelHidden: false,
                oldNumber: 6,
            },
            {
                name: 'wishes',
                label: 'Wensen',
                kind: RequestFieldKind.Textarea,
                required: false,
                longest: LONGEST_FORM_TEXT,
                hint: 'Bijv. tijd, gerechten, allergieën',
                autofill: null,
                labelHidden: false,
                oldNumber: 8,
            },
        ],
        oldFields: [
            { oldNumber: 3, label: 'E-mailadres' },
            { oldNumber: 5, label: 'Tijd ophalen' },
            { oldNumber: 7, label: 'Gelegenheid' },
            { oldNumber: 9, label: 'Privacy' },
        ],
    },
    [FormKind.Contact]: {
        title: 'Contact',
        number: 2,
        fields: [
            {
                name: 'name',
                label: 'Naam',
                kind: RequestFieldKind.Text,
                required: true,
                longest: LONGEST_FORM_NAME,
                hint: '',
                autofill: 'name',
                labelHidden: false,
                oldNumber: 1,
            },
            {
                name: 'email',
                label: 'E-mailadres',
                kind: RequestFieldKind.Email,
                required: true,
                longest: LONGEST_EMAIL,
                hint: '',
                autofill: 'email',
                labelHidden: false,
                oldNumber: 2,
            },
            {
                name: 'message',
                label: 'Bericht',
                kind: RequestFieldKind.Textarea,
                required: true,
                longest: LONGEST_FORM_TEXT,
                hint: '',
                autofill: null,
                labelHidden: false,
                oldNumber: 4,
            },
        ],
        oldFields: [
            { oldNumber: 3, label: 'Telefoon' },
            { oldNumber: 5, label: 'Privacy' },
        ],
    },
    [FormKind.Newsletter]: {
        title: 'Nieuwsbrief',
        number: 3,
        fields: [
            {
                name: 'email',
                label: 'E-mailadres',
                kind: RequestFieldKind.Email,
                required: true,
                longest: LONGEST_EMAIL,
                hint: 'Je e-mailadres',
                autofill: 'email',
                labelHidden: true,
                oldNumber: 1,
            },
        ],
        oldFields: [],
    },
} as const satisfies Readonly<Record<FormKind, RequestFormFields>>;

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
