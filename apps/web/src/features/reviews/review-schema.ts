import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { CustomerReview, GuestReview } from '@minomarkt/shared/shapes/people';
import type {
    ProblemValues,
    ShopProblem,
} from '@minomarkt/shared/shapes/problem';
import type * as z from 'zod';

import type { Translator } from '~/lib/i18n/translator';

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
    readonly path?: readonly PropertyKey[] | undefined;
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

export interface ReviewTexts {
    readonly fault: string;
    readonly invalidEmail: string;
    readonly notVerified: string;
    readonly otherCustomer: string;
    readonly t: Translator<'dish.reviews'>;
}

const FIELDS: readonly ReviewField[] = Object.values(ReviewField);

function isReviewField(field: string): field is ReviewField {
    return FIELDS.some((known) => known === field);
}

function textOf(
    missing: MissingDetail,
    field: ReviewField,
    { invalidEmail, t }: ReviewTexts,
): string {
    if (missing.fault === DetailFault.TooLong) {
        return t('tooLong', { maximum: String(missing.maximum) });
    }
    return missing.fault === DetailFault.Invalid && field === ReviewField.Email
        ? invalidEmail
        : t(`fields.${field}`);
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
    return {
        fault:
            issue.code === 'invalid_format'
                ? DetailFault.Invalid
                : DetailFault.Required,
        field,
    };
}

export function fieldTextsOf(
    missing: readonly MissingDetail[],
    texts: ReviewTexts,
): readonly FieldText[] {
    return missing.flatMap((detail) =>
        isReviewField(detail.field)
            ? [
                  {
                      field: detail.field,
                      text: textOf(detail, detail.field, texts),
                  },
              ]
            : [],
    );
}

export function textOfIssue(issue: ReviewIssue, texts: ReviewTexts): string {
    return (
        fieldTextsOf([missingDetailOf(issue)], texts)[0]?.text ?? texts.fault
    );
}

export function textOfProblem(
    { code }: Pick<ShopProblem, 'code'>,
    { fault, notVerified, otherCustomer, t }: ReviewTexts,
): string {
    switch (code) {
        case ProblemCode.ChangedMeanwhile: {
            return otherCustomer;
        }
        case ProblemCode.NotVerified: {
            return notVerified;
        }
        case ProblemCode.TooManyAttempts: {
            return t('tooMany');
        }
        default: {
            return fault;
        }
    }
}
