import {
    SHOP_EVENT_CONTENT,
    ShopEvent,
} from '@minomarkt/shared/events';
import { revalidateTag } from 'next/cache';
import * as z from 'zod';

import {
    CacheName,
    categoryCacheName,
    dishCacheName,
    isCacheName,
    packageCacheName,
} from '~/server/cache-names';

const MOST_NAMES = 5000;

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
    if (question.event === ShopEvent.SettingsChanged) {
        return [CacheName.Settings, CacheName.Hours];
    }
    const { categoryIds, dishIds, packageIds } = question.content;
    return [
        CacheName.Menu,
        ...dishIds.map(dishCacheName),
        ...packageIds.map(packageCacheName),
        ...categoryIds.map(categoryCacheName),
    ];
}

export async function POST(request: Request): Promise<Response> {
    const body: unknown = await request.json().catch(() => null);
    const question = Question.safeParse(body);
    if (!question.success) {
        return new Response(null, { status: 400 });
    }
    for (const name of namesOf(question.data)) {
        revalidateTag(name, { expire: 0 });
    }
    return new Response(null, { status: 204 });
}
