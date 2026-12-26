import { ProblemCode, ShopProblem } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { askShop } from '../../components/access/ask-shop.ts';

const PEOPLE = '/admin/shop/people';

export const ERASE_ADDRESS = `${PEOPLE}/erase` as const;
export const PRIVACY_KEY = ['shop', 'privacy-requests'] as const;

const count = z.int().nonnegative();

const OrderToChoose = z.object({
    id: z.string(),
    name: z.string(),
    number: z.string(),
});

const DataPreview = z.object({
    hasAccount: z.boolean(),
    name: z.string(),
    orders: z.array(OrderToChoose.extend({ isOpen: z.boolean() })),
    parts: z.array(z.object({ count, title: z.string() })),
    samePhone: z.array(OrderToChoose),
});

export type DataPreview = z.infer<typeof DataPreview>;

const PrivacyRequestForStaff = z.object({
    askedAt: Moment,
    contact: z.string().nullable(),
    doneAt: Moment.nullable(),
    id: z.string(),
    kind: z.enum(PrivacyKind),
    oldOrders: z.array(z.string()),
    person: NamedPerson.nullable(),
    sources: z.array(
        z.object({ erased: count, isDone: z.boolean(), name: z.string() }),
    ),
    state: z.enum(PrivacyState),
    waitsFor: z.array(z.string()),
});

export type PrivacyRequestForStaff = z.infer<typeof PrivacyRequestForStaff>;

const FoundPrivacyRequests = z.object({
    requests: z.array(PrivacyRequestForStaff),
    total: count,
});

export interface PersonToHandle {
    readonly contact: string;
    readonly isChecked: boolean;
    readonly leaveOut: readonly string[];
}

export type PreviewAnswer =
    | { readonly isWrong: true }
    | { readonly isWrong: false; readonly preview: DataPreview };

export async function readPreview(
    contact: string,
    leaveOut: readonly string[],
): Promise<PreviewAnswer> {
    const asked = await askShop(`${PEOPLE}/find`, {
        body: { contact, leaveOut },
    });
    if (asked.isDone) {
        return { isWrong: false, preview: DataPreview.parse(asked.answer) };
    }
    if (asked.problem?.code === ProblemCode.DetailsMissing) {
        return { isWrong: true };
    }
    throw new Error('The data could not be read');
}

export async function readPrivacyRequests(page: number) {
    const asked = await askShop(`${PEOPLE}/requests?page=${page}`);
    if (!asked.isDone) {
        throw new Error('The requests could not be read');
    }
    return FoundPrivacyRequests.parse(asked.answer);
}

export async function downloadData(
    person: PersonToHandle,
    type: 'html' | 'json',
): Promise<ProblemCode | null> {
    const response = await fetch(`${PEOPLE}/export`, {
        body: JSON.stringify({ ...person, type }),
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
    if (!response.ok) {
        const answer: unknown = await response.json().catch(() => null);
        const problem = ShopProblem.safeParse(answer);
        return problem.success ? problem.data.code : ProblemCode.Busy;
    }
    const address = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = address;
    link.download = `gegevens-van-klant.${type}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
    return null;
}
