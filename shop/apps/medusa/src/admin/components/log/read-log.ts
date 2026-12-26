import { Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';

export const LOG = '/admin/shop/log';

export const FILTERS = [
    'result',
    'person',
    'channel',
    'action',
    'order',
    'from',
    'until',
] as const;

export type LogFilter = (typeof FILTERS)[number];

const LogLine = z.object({
    action: z.string(),
    channel: z.enum(Channel),
    details: z.record(z.string(), z.unknown()),
    id: z.string(),
    order: z.object({ id: z.string(), number: z.string() }).nullable(),
    person: z.object({ id: z.string(), name: z.string() }).nullable(),
    result: z.enum(ActionResult),
    role: z.enum(Role).nullable(),
    subject: z.string().nullable(),
    time: z.string(),
});

export type LogLine = z.infer<typeof LogLine>;

const LogPage = z.object({
    lines: z.array(LogLine),
    perPage: z.number(),
    total: z.number(),
});

export type LogPage = z.infer<typeof LogPage>;

export function questionOf(parameters: URLSearchParams): URLSearchParams {
    return new URLSearchParams(
        [...FILTERS, 'page'].flatMap((name) => {
            const value = parameters.get(name)?.trim();
            return value ? [[name, value]] : [];
        }),
    );
}

export async function readLog(question: string): Promise<LogPage> {
    const asked = await askShop(`${LOG}?${question}`);
    if (!asked.isDone) {
        throw new Error('The log could not be read');
    }
    return LogPage.parse(asked.answer);
}
