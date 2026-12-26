import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { Id } from '@minomarkt/shared/shapes/basics';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SendResult, sendOutsideCopy } from '../../lib/outside-copy.ts';
import algolia, {
    CHANGED_DOCUMENTS,
} from '../../outside-copies/algolia.ts';
import {
    countCompounds,
    forgetCompounds,
} from '../../workflows/search/compounds.ts';
import {
    countSalesRank,
    readRankChanges,
} from '../../workflows/search/count-sales-rank.ts';
import {
    fillList,
    SearchList,
} from '../../workflows/search/fill-list.ts';
import { ALGOLIA_OPTIONS } from '../../workflows/search/index-settings.ts';
import { putSearchSettings } from '../../workflows/search/put-search-settings.ts';
import { readSearchList } from '../../workflows/search/read-search-list.ts';
import {
    refreshSearch,
    type SearchRefresh,
} from '../../workflows/search/refresh-search.ts';
import {
    defineCommand,
    defineWork,
    NoInput,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';

const SETTINGS = 'search-settings';
const RANKING = 'search-ranking';
const REBUILD = 'search-rebuild';
const SYNC = 'search-sync';
const COMPOUNDS = 'search-forget-compounds';

const LIST_NAMES = {
    [SearchList.Dishes]: 'Eigen zoeklijst',
    [SearchList.Site]: 'Zoeklijst bij Algolia',
} as const satisfies Readonly<Record<SearchList, string>>;

const LISTS = [SearchList.Dishes, SearchList.Site] as const;

const SyncInput = z.strictObject({ dish: Id.optional() });

type Filling = Parameters<typeof fillList>[2];

interface Changes {
    readonly removed: number;
    readonly written: number;
}

function requireOn<Value>(value: Value | null): Value {
    if (value === null) {
        throw new Error(
            'Algolia staat uit, is niet ingevuld bij de instellingen onder Zoeken, of mag in deze winkel niet worden gebruikt.',
        );
    }
    return value;
}

async function countChanges(
    scope: MedusaContainer,
    list: SearchList,
    filling: Filling,
): Promise<Changes> {
    let removed = 0;
    let written = 0;
    for await (const changes of fillList(scope, list, filling)) {
        for (const change of changes) {
            if (change.action === 'upsert') {
                written += change.documents.length;
            } else {
                removed += change.filters.id.length;
            }
        }
    }
    return { removed, written };
}

async function changeLines(
    scope: MedusaContainer,
    filling: Filling,
): Promise<string[]> {
    const lines: string[] = [];
    for (const list of LISTS) {
        const { removed, written } = await countChanges(scope, list, filling);
        lines.push(
            `${LIST_NAMES[list]}: ${written} bijwerken, ${removed} verwijderen.`,
        );
    }
    return lines;
}

function fillingFor(dish: string | undefined): Filling {
    return dish === undefined
        ? { catchup: { since: new Date(0) } }
        : { filters: { id: [dish] } };
}

async function syncLists(
    scope: MedusaContainer,
    dish: string | undefined,
): Promise<void> {
    const search = scope.resolve(Modules.SEARCH);
    if (dish !== undefined) {
        for (const index of LISTS) {
            await search.reindex({ filters: { id: [dish] }, index });
        }
        return;
    }
    await search.reindex({ index: SearchList.Dishes, since: new Date(0) });
    const result = await sendOutsideCopy(scope, algolia, CHANGED_DOCUMENTS);
    if (result !== SendResult.Done) {
        throw new Error(
            'Algolia heeft de wijzigingen nog niet. De taak outside-copies probeert het vanzelf opnieuw.',
        );
    }
}

function refreshText({ failed, rebuilt, refused }: SearchRefresh): string {
    return [
        ...rebuilt.map((list) => `${LIST_NAMES[list]} is opnieuw gevuld.`),
        ...refused.map(
            ({ found, list, present }) =>
                `${LIST_NAMES[list]} is niet vervangen: er zijn ${found} gevonden, en er staan er nu ${present} in.`,
        ),
        ...failed.map(
            ({ error, list }) => `${LIST_NAMES[list]} is mislukt: ${error}.`,
        ),
    ].join(' ');
}

export default defineCommand({
    summary: 'Zoeken',
    works: {
        'forget-compounds': defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const count = await logWork(context, COMPOUNDS, async () =>
                    requireOn(await forgetCompounds()),
                );
                return {
                    lines: [
                        `${count} samengestelde woorden zijn uit Algolia gehaald.`,
                    ],
                };
            },
            summary:
                'Haalt onze samengestelde woorden uit Algolia, alleen voor de weg terug',
            test: async () => ({
                lines: [
                    `${requireOn(await countCompounds())} samengestelde woorden zouden uit Algolia gaan.`,
                ],
            }),
        }),
        ranking: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const { scope } = context;
                const { changed } = await logWork(
                    context,
                    RANKING,
                    async () => {
                        const { result } = await countSalesRank(scope).run();
                        await syncLists(scope, undefined);
                        return result;
                    },
                );
                return {
                    lines: [
                        `De verkooprangorde is veranderd voor ${changed} gerechten en pakketten, en staat in de zoeklijsten.`,
                    ],
                };
            },
            summary:
                'Telt de verkopen van 90 dagen en zet de rangorde in de zoeklijsten',
            test: async ({ scope }) => {
                const { changed } = await readRankChanges(scope);
                return {
                    lines: [
                        `De verkooprangorde zou veranderen voor ${changed} gerechten en pakketten.`,
                    ],
                };
            },
        }),
        rebuild: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const refresh = await logWork(
                    context,
                    REBUILD,
                    async () =>
                        (await refreshSearch(context.scope).run()).result,
                    ({ rebuilt }) =>
                        rebuilt.length === LISTS.length
                            ? ActionResult.Done
                            : ActionResult.Failed,
                );
                const text = refreshText(refresh);
                if (refresh.rebuilt.length < LISTS.length) {
                    throw new Error(text);
                }
                return { lines: [text] };
            },
            summary:
                'Vult de zoeklijsten helemaal opnieuw, met instellingen en synoniemen',
            test: async ({ scope }) => ({
                lines: await changeLines(scope, {}),
            }),
        }),
        settings: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const list = await logWork(context, SETTINGS, async () =>
                    requireOn(await putSearchSettings(context.scope)),
                );
                return {
                    lines: [
                        `De instellingen en synoniemen van ${list} staan weer goed.`,
                    ],
                };
            },
            summary:
                'Zet instellingen en synoniemen opnieuw bij Algolia, zonder de gerechten te wijzigen',
            test: async ({ scope }) => {
                const list = requireOn(await readSearchList(scope));
                const { compounds, synonyms } = ALGOLIA_OPTIONS;
                return {
                    lines: [
                        `${list} zou de instellingen krijgen, met ${synonyms.length} synoniemen en ${compounds.length} samengestelde woorden.`,
                    ],
                };
            },
        }),
        sync: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: SyncInput,
            run: async (context, { dish }) => {
                await logWork(context, SYNC, () =>
                    syncLists(context.scope, dish),
                );
                return { lines: ['De zoeklijsten zijn bijgewerkt.'] };
            },
            summary:
                'Zet alleen wat veranderde in de zoeklijsten: [dish=<id van één gerecht>]',
            test: async ({ scope }, { dish }) => ({
                lines: await changeLines(scope, fillingFor(dish)),
            }),
        }),
    },
});
