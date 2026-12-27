import type { Logger, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import { describeError } from '~/lib/describe-error';
import { raiseAlert } from '~/workflows/messages/raise-alert';

import { TooFewDocuments } from './fill-list';
import { SEARCH_LISTS, type SearchList } from './search-lists';

const WithStatus = z.object({ status: z.int() });
const WithCause = z.object({ cause: WithStatus });

export interface RefusedRebuild {
    readonly found: number;
    readonly list: SearchList;
    readonly present: number;
}

export interface FailedRebuild {
    readonly error: string;
    readonly list: SearchList;
    readonly status: number | null;
}

export interface SearchRefresh {
    readonly failed: readonly FailedRebuild[];
    readonly rebuilt: readonly SearchList[];
    readonly refused: readonly RefusedRebuild[];
}

export function statusOf(error: unknown): number | null {
    return (
        WithStatus.safeParse(error).data?.status ??
        WithCause.safeParse(error).data?.cause.status ??
        null
    );
}

async function rebuildLists(scope: MedusaContainer): Promise<SearchRefresh> {
    const failed: FailedRebuild[] = [];
    const rebuilt: SearchList[] = [];
    const refused: RefusedRebuild[] = [];
    for (const list of SEARCH_LISTS) {
        try {
            await scope.resolve(Modules.SEARCH).reindex({ index: list });
            rebuilt.push(list);
        } catch (error) {
            const tooFew = TooFewDocuments.safeParse(error);
            if (tooFew.success) {
                const { found, present } = tooFew.data;
                refused.push({ found, list, present });
                continue;
            }
            scope
                .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
                .error(
                    `The search list "${list}" was not rebuilt.`,
                    error instanceof Error ? error : undefined,
                );
            failed.push({
                error: describeError(error),
                list,
                status: statusOf(error),
            });
        }
    }
    return { failed, rebuilt, refused };
}

const rebuildListsStep = createStep(
    'rebuild-search-lists',
    async (_input: undefined, { container }) =>
        new StepResponse(await rebuildLists(container)),
);

export const refreshSearch = createWorkflow('refresh-search', () => {
    const refresh = rebuildListsStep();
    when(
        'search-refresh-refused',
        { refresh },
        ({ refresh: { refused } }) => refused.length > 0,
    ).then(() => {
        const subject = transform({ refresh }, ({ refresh: { refused } }) => ({
            type: 'search',
            id: `${refused[0]?.list}:${dayOf(new Date())}`,
        }));
        const values = transform({ refresh }, ({ refresh: { refused } }) => ({
            found: refused[0]?.found,
            present: refused[0]?.present,
        }));
        raiseAlert(AlertKind.SearchRefreshRefused, subject, values);
    });
    return new WorkflowResponse(refresh);
});
