import { SHOP_EVENT_CONTENT, ShopEvent } from '@minomarkt/shared/events';
import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import * as z from 'zod';

import { renewAddressBook } from '~/features/addresses/renew-address-book';
import { CacheName, isCacheName } from '~/server/cache-names';
import { forgetReadings } from '~/server/keep';

const MOST_NAMES = 5000;

const EMPTIED = { expire: 0 } as const;
const MADE_OLD = 'max';

const Question = z.union([
    z.object({ all: z.literal(true) }),
    z.object({
        names: z.array(z.string().refine(isCacheName)).min(1).max(MOST_NAMES),
    }),
    z.object({
        content: SHOP_EVENT_CONTENT[ShopEvent.DishChanged],
        event: z.literal(ShopEvent.DishChanged),
    }),
    z.object({
        content: SHOP_EVENT_CONTENT[ShopEvent.SettingsChanged],
        event: z.literal(ShopEvent.SettingsChanged),
    }),
]);

function namesOf(question: z.infer<typeof Question>): readonly string[] {
    if ('all' in question) {
        return Object.values(CacheName);
    }
    if ('names' in question) {
        return question.names;
    }
    return question.event === ShopEvent.SettingsChanged
        ? [CacheName.Settings, CacheName.Hours]
        : [CacheName.Menu];
}

export async function POST(request: Request): Promise<Response> {
    const body: unknown = await request.json().catch(() => null);
    const question = Question.safeParse(body);
    if (!question.success) {
        return new Response(null, { status: 400 });
    }
    const change = 'all' in question.data ? EMPTIED : MADE_OLD;
    for (const name of namesOf(question.data)) {
        revalidateTag(name, change);
    }
    forgetReadings();
    after(renewAddressBook);
    return new Response(null, { status: 204 });
}
