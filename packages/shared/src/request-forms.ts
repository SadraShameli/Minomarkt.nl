import {
    LONGEST_EMAIL,
    LONGEST_FORM_NAME,
    LONGEST_FORM_TEXT,
} from './values/lengths.ts';
import { FormKind, RequestFieldKind } from './values/requests.ts';

export interface RequestField {
    readonly name: string;
    readonly label: string;
    readonly kind: RequestFieldKind;
    readonly required: boolean;
    readonly longest: number | null;
    readonly hint: string;
    readonly autofill: string | null;
    readonly labelHidden: boolean;
}

export interface RequestFormFields {
    readonly title: string;
    readonly fields: readonly RequestField[];
}

export const RequestForms = {
    [FormKind.Catering]: {
        title: 'Cateringaanvraag',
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
            },
        ],
    },
    [FormKind.Contact]: {
        title: 'Contact',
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
            },
        ],
    },
    [FormKind.Newsletter]: {
        title: 'Nieuwsbrief',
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
            },
        ],
    },
} as const satisfies Readonly<Record<FormKind, RequestFormFields>>;
