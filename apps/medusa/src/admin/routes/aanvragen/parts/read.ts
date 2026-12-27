import { RequestForms } from '@minomarkt/shared/request-forms';
import { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { FormKind, RequestFieldKind } from '@minomarkt/shared/values/requests';
import { z } from 'zod';

import { RequestView } from '~/workflows/requests/request-views';

export const REQUESTS = '/admin/shop/requests';
export const REQUESTS_KEY = ['shop', 'requests'] as const;

const LONGEST_PREVIEW = 90;

const count = z.number().int().nonnegative();

export const FoundRequests = z.object({
    numbers: z.record(z.enum(RequestView), count),
    requests: z.array(RequestForStaff),
    total: count,
    unread: count,
});

export type FoundRequests = z.infer<typeof FoundRequests>;

export const OpenedRequest = z.object({
    assignees: z.array(NamedPerson),
    request: RequestForStaff,
});

export function senderOf({
    email,
    name,
    phone,
}: Pick<RequestForStaff, 'email' | 'name' | 'phone'>): string | null {
    return name || (email ?? '') || phone;
}

export function previewOf({
    answers,
    form,
}: Pick<RequestForStaff, 'answers' | 'form'>): string {
    const label = RequestForms[form].fields.find(
        ({ kind }) => kind === RequestFieldKind.Textarea,
    )?.label;
    const text = answers.find((answer) => answer.label === label)?.value ?? '';
    return text.length > LONGEST_PREVIEW
        ? `${text.slice(0, LONGEST_PREVIEW).trimEnd()}…`
        : text;
}

export function statusOf({
    closedAt,
    form,
    signup,
}: Pick<RequestForStaff, 'closedAt' | 'form' | 'signup'>): string | null {
    if (form === FormKind.Newsletter) {
        return signup;
    }
    return closedAt === null ? 'open' : 'closed';
}
