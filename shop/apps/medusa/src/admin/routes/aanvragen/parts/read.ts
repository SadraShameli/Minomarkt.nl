import { ProblemCode } from '@minomarkt/shared/problems';
import {
    RequestForms,
    RequestForStaff,
} from '@minomarkt/shared/shapes/requests';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { FormKind, RequestFieldKind } from '@minomarkt/shared/values/requests';
import { z } from 'zod';

import { RequestView } from '../../../../workflows/requests/request-views.ts';
import { askShop } from '../../../components/access/ask-shop.ts';

export const REQUESTS = '/admin/shop/requests';
export const REQUESTS_KEY = ['shop', 'requests'] as const;

const LONGEST_PREVIEW = 90;

const count = z.number().int().nonnegative();

const FoundRequests = z.object({
    numbers: z.record(z.enum(RequestView), count),
    requests: z.array(RequestForStaff),
    total: count,
    unread: count,
});

export type FoundRequests = z.infer<typeof FoundRequests>;

const OpenedRequest = z.object({
    assignees: z.array(NamedPerson),
    request: RequestForStaff,
});

export type OpenedRequest = z.infer<typeof OpenedRequest>;

export async function readRequests(
    question: URLSearchParams,
    isOwnRefresh: boolean,
): Promise<FoundRequests> {
    const asked = await askShop(`${REQUESTS}?${question}`, { isOwnRefresh });
    if (!asked.isDone) {
        throw new Error('The requests could not be read');
    }
    return FoundRequests.parse(asked.answer);
}

export async function readRequest(
    id: string,
    isOwnRefresh: boolean,
): Promise<OpenedRequest | null> {
    const asked = await askShop(`${REQUESTS}/${encodeURIComponent(id)}`, {
        isOwnRefresh,
    });
    if (asked.isDone) {
        return OpenedRequest.parse(asked.answer);
    }
    if (asked.problem?.code === ProblemCode.NotFound) {
        return null;
    }
    throw new Error('The request could not be read');
}

export function senderOf({
    email,
    name,
    phone,
}: Pick<RequestForStaff, 'email' | 'name' | 'phone'>): string | null {
    return name || email || phone;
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
