import type { Logger, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    MedusaError,
    Modules,
} from '@medusajs/framework/utils';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { z } from 'zod';

const LIST = 'site';
const KEEP_MS = 60_000;
const LONGEST_ANSWER_MS = 2000;

const Answer = z.object({ index: z.string().min(1) });
const NoList = z.object({ type: z.literal(MedusaError.Types.NOT_FOUND) });

let kept: { name: Promise<string | null>; until: number } | null = null;

async function askName(scope: MedusaContainer): Promise<string> {
    const { provider_metadata } = await scope
        .resolve(Modules.SEARCH)
        .search({ entity: LIST, fields: ['id'], pagination: { take: 1 } });
    return Answer.parse(provider_metadata).index;
}

async function readName(scope: MedusaContainer): Promise<string | null> {
    const tooSlow = Promise.withResolvers<never>();
    const timer = setTimeout(() => {
        tooSlow.reject(new Error(`No answer in ${LONGEST_ANSWER_MS} ms.`));
    }, LONGEST_ANSWER_MS);
    try {
        const name = await Promise.race([askName(scope), tooSlow.promise]);
        return mayLeave(OutsideService.Algolia, name) ? name : null;
    } catch (error) {
        if (!NoList.safeParse(error).success) {
            scope
                .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
                .error(
                    'The name of the search list cannot be read.',
                    error instanceof Error ? error : undefined,
                );
        }
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export function readSearchList(
    scope: MedusaContainer,
): Promise<string | null> {
    if (kept === null || kept.until <= Date.now()) {
        kept = { name: readName(scope), until: Date.now() + KEEP_MS };
    }
    return kept.name;
}
