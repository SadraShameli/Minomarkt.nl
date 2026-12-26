import {
    DetailFault,
    ProblemCode,
    type ProblemValues,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import {
    CustomerReview,
    GuestReview,
} from '@minomarkt/shared/shapes/people';
import type * as z from 'zod';

export const ReviewField = {
    Stars: 'stars',
    Text: 'text',
    Name: 'name',
    Email: 'email',
} as const;

export type ReviewField = (typeof ReviewField)[keyof typeof ReviewField];

type MissingDetail = ProblemValues<
    typeof ProblemCode.DetailsMissing
>['fields'][number];

interface ReviewIssue {
    readonly code?: string;
    readonly maximum?: unknown;
    readonly origin?: unknown;
    readonly path?: readonly PropertyKey[];
}

interface FieldText {
    readonly field: ReviewField;
    readonly text: string;
}

export const STARS = [1, 2, 3, 4, 5] as const;

const FROM_PAGE = { dishId: true, orderKey: true } as const;

export const GuestEntry = GuestReview.omit(FROM_PAGE);
export const CustomerEntry = CustomerReview.omit(FROM_PAGE);
export type ReviewEntry = z.infer<typeof CustomerEntry> &
    Partial<z.infer<typeof GuestEntry>>;

export const SignedInReview = GuestReview.partial({ name: true, email: true });
export type SentReview = z.infer<typeof SignedInReview>;

export const GENERAL_FAULT = 'Er ging iets mis. Probeer het opnieuw.';
export const TOO_SLOW =
    'Dit duurt te lang. Controleer je internet en probeer het opnieuw.';
const TOO_MANY_REVIEWS =
    'Je hebt het afgelopen uur al een paar beoordelingen geplaatst. ' +
    'Probeer het later opnieuw.';
const INVALID_EMAIL = 'Vul een geldig e-mailadres in.';

const REQUIRED_TEXTS: Readonly<Record<ReviewField, string>> = {
    [ReviewField.Stars]: 'Kies een aantal sterren.',
    [ReviewField.Text]: 'Vul je beoordeling in.',
    [ReviewField.Name]: 'Vul je naam in.',
    [ReviewField.Email]: 'Vul je e-mailadres in.',
};

function isReviewField(field: string): field is ReviewField {
    return Object.hasOwn(REQUIRED_TEXTS, field);
}

function textOf(missing: MissingDetail, field: ReviewField): string {
    if (missing.fault === DetailFault.TooLong) {
        return `Gebruik maximaal ${missing.maximum} tekens.`;
    }
    return missing.fault === DetailFault.Invalid && field === ReviewField.Email
        ? INVALID_EMAIL
        : REQUIRED_TEXTS[field];
}

export function missingDetailOf(issue: ReviewIssue): MissingDetail {
    const field = String(issue.path?.[0] ?? '');
    if (issue.code === 'too_big' && issue.origin === 'string') {
        return {
            fault: DetailFault.TooLong,
            field,
            maximum: Number(issue.maximum),
        };
    }
    return issue.code === 'invalid_format'
        ? { fault: DetailFault.Invalid, field }
        : { fault: DetailFault.Required, field };
}

export function fieldTextsOf(
    missing: readonly MissingDetail[],
): readonly FieldText[] {
    return missing.flatMap((detail) =>
        isReviewField(detail.field)
            ? [{ field: detail.field, text: textOf(detail, detail.field) }]
            : [],
    );
}

export function textOfIssue(issue: ReviewIssue): string {
    return fieldTextsOf([missingDetailOf(issue)])[0]?.text ?? GENERAL_FAULT;
}

export function textOfProblem({ code }: Pick<ShopProblem, 'code'>): string {
    return code === ProblemCode.TooManyAttempts
        ? TOO_MANY_REVIEWS
        : GENERAL_FAULT;
}
