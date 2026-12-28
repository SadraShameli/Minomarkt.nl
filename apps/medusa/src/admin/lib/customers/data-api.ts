import { ProblemCode } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { askShop } from '~/admin/components/access/ask-shop';
import { pagePerson } from '~/admin/components/access/page-person';
import { readFromShop } from '~/admin/components/access/read-shop';
import { saveFile } from '~/admin/lib/save-file';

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

export function readPrivacyRequests(page: number) {
    return readFromShop(
        `${PEOPLE}/requests?page=${page}`,
        FoundPrivacyRequests,
    );
}

export async function downloadData(
    person: PersonToHandle,
    type: 'html' | 'json',
): Promise<void> {
    const response = await pagePerson.ask(`${PEOPLE}/export`, {
        body: JSON.stringify({ ...person, type }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
    if (!response.ok) {
        throw new Error('The data could not be downloaded');
    }
    await saveFile(response, `gegevens-van-klant.${type}`);
}
