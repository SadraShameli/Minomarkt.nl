import { LONGEST_EMAIL } from './values/lengths.ts';
import { RequestFieldKind } from './values/requests.ts';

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

export const NEWSLETTER_FIELD = {
    name: 'email',
    label: 'E-mailadres',
    kind: RequestFieldKind.Email,
    required: true,
    longest: LONGEST_EMAIL,
    hint: 'Je e-mailadres',
    autofill: 'email',
    labelHidden: true,
} as const satisfies RequestField;
