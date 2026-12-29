import type { Id } from '@minomarkt/shared/shapes/basics';
import type { QueryClient } from '@tanstack/react-query';
import type * as z from 'zod';

import { pageOf } from '~/lib/page-person';
import { signedInMark } from '~/lib/signed-in-marker';

import { askSite, OTHER_PERSON, SiteRefusal } from './ask-site';
import { queryKeys } from './query-keys';

const SIGNED_OUT = 401;

const NOT_THIS_PERSON: ReadonlySet<number> = new Set([
    OTHER_PERSON,
    SIGNED_OUT,
]);

export interface Asking {
    readonly client: QueryClient;
    readonly signal: AbortSignal;
}

export async function askOwn<Shape extends z.ZodType>(
    owner: Id,
    address: string,
    shape: Shape,
    { client, signal }: Asking,
    headers: Readonly<Record<string, string>> = {},
): Promise<z.output<Shape>> {
    const mark = signedInMark();
    try {
        const answer = await askSite(address, shape, signal, {
            ...headers,
            ...pageOf(owner),
        });
        if (signedInMark() !== mark) {
            throw new SiteRefusal(OTHER_PERSON);
        }
        return answer;
    } catch (error) {
        if (error instanceof SiteRefusal && NOT_THIS_PERSON.has(error.status)) {
            void client.invalidateQueries({ queryKey: queryKeys.visitor });
        }
        throw error;
    }
}
