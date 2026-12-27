import type { MedusaContainer } from '@medusajs/framework/types';
import { pricesOfPieces, sumOf, toEuros } from '@minomarkt/money';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { AlgoliaClick } from '@minomarkt/shared/shapes/algolia-click';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import { MeasuringChoice } from '@minomarkt/shared/values/people';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import {
    insightsClient,
    type PurchasedObjectIDsAfterSearch,
} from 'algoliasearch';
import { z } from 'zod';

import { fingerprintOf } from '~/lib/outside-copy';
import { readSettings } from '~/modules/system/settings/read';
import { readSearchLists } from '~/workflows/search/read-search-lists';

import {
    EventAnswer,
    type EventResult,
    isTooOld,
    type KeptMeasuring,
    readKeptMeasuring,
    readRecord,
    wasSent,
} from './measured-orders';
import { type PaidLine, readPaidOrder } from './order-items';

const PURCHASE = {
    eventName: 'Order Completed',
    eventType: 'conversion',
    eventSubtype: 'purchase',
    currency: 'EUR',
} as const;
const NAMELESS_TOKEN_START = 'anonymous-';
export const VISITOR_TOKEN = /^[\w=/+-]{1,128}$/;
const QUERY_NUMBER = /^[0-9a-f]{32}$/;
const MOST_LINES = 20;
export const INSIGHTS_TIMES = {
    connect: 2000,
    read: 5000,
    write: 5000,
} as const;

const REFUSED_FOR_GOOD: ReadonlySet<number> = new Set([
    400, 404, 405, 413, 422,
]);

const RefusedByAlgolia = z.object({ status: z.number() });

type AlgoliaEvent = PurchasedObjectIDsAfterSearch;

type ClickedPieces = {
    readonly cents: number;
    readonly dishId: string;
    readonly listName: string;
    readonly pieces: number;
    readonly queryNumber: string | null;
};

export interface AlgoliaOrderInput {
    readonly orderId: string;
}

type Prepared =
    | { readonly events: AlgoliaEvent[]; readonly result: null }
    | { readonly events: null; readonly result: EventResult };

export function mayBeSentToAlgolia({ statistics }: KeptMeasuring): boolean {
    return statistics === MeasuringChoice.Yes;
}

function withoutEvents(
    answer: typeof EventAnswer.Later | typeof EventAnswer.Never,
): Prepared {
    return { events: null, result: { answer } };
}

function eurosOf(cents: number): number {
    return Number(toEuros(cents));
}

function centsWithoutVat({ netCents, vatCents }: PaidLine): number {
    return netCents - vatCents;
}

function clickedPieces(
    lines: readonly PaidLine[],
    clicks: readonly AlgoliaClick[],
    listInUse: string,
): ClickedPieces[] {
    return lines.flatMap((line) => {
        const click = clicks.find(
            ({ dishId, listName, queryNumber }) =>
                dishId === line.dishId &&
                listName !== '' &&
                QUERY_NUMBER.test(queryNumber),
        );
        return pricesOfPieces(centsWithoutVat(line), line.pieces).map(
            (equal) => ({
                ...equal,
                dishId: line.dishId,
                listName: click?.listName ?? listInUse,
                queryNumber: click?.queryNumber ?? null,
            }),
        );
    });
}

function inParts<Entry>(entries: readonly Entry[]): Entry[][] {
    return Array.from(
        { length: Math.ceil(entries.length / MOST_LINES) },
        (_, part) => entries.slice(part * MOST_LINES, (part + 1) * MOST_LINES),
    );
}

export function algoliaEvents(
    lines: readonly PaidLine[],
    {
        clicks,
        listInUse,
        moment,
        token,
    }: {
        readonly clicks: readonly AlgoliaClick[];
        readonly listInUse: string;
        readonly moment: Date;
        readonly token: string;
    },
): AlgoliaEvent[] {
    const perList = Map.groupBy(
        clickedPieces(lines, clicks, listInUse),
        ({ listName }) => listName,
    );
    return [...perList].flatMap(([index, entries]) =>
        inParts(entries).map((part) => ({
            ...PURCHASE,
            index,
            userToken: token,
            timestamp: moment.getTime(),
            objectIDs: part.map(({ dishId }) => dishId),
            objectData: part.map(({ cents, pieces, queryNumber }) => ({
                price: eurosOf(cents),
                quantity: pieces,
                ...(queryNumber && { queryID: queryNumber }),
            })),
            value: eurosOf(
                sumOf(part, ({ cents, pieces }) => cents * pieces),
            ),
        })),
    );
}

async function prepareAlgoliaOrder(
    scope: MedusaContainer,
    { orderId }: AlgoliaOrderInput,
): Promise<Prepared> {
    const copy = {
        service: OutsideCopyService.AlgoliaOrders,
        subject: orderId,
    };
    const record = await readRecord(scope, orderId);
    const measuring = record && readKeptMeasuring(record);
    if (
        measuring?.statistics !== MeasuringChoice.Yes ||
        !record?.received_at ||
        isTooOld(new Date(record.received_at)) ||
        (await wasSent(scope, copy))
    ) {
        return withoutEvents(EventAnswer.Never);
    }
    const { lines } = await readPaidOrder(scope, orderId);
    const listInUse = (await readSearchLists(scope))[
        StoredLocale.parse(record.language)
    ];
    if (lines.length === 0 || !listInUse) {
        return withoutEvents(EventAnswer.Later);
    }
    const token = measuring.algoliaToken ?? '';
    return {
        result: null,
        events: algoliaEvents(lines, {
            clicks: measuring.algoliaClicks,
            listInUse,
            moment: new Date(record.received_at),
            token: VISITOR_TOKEN.test(token)
                ? token
                : `${NAMELESS_TOKEN_START}${crypto.randomUUID()}`,
        }),
    };
}

export async function pushAlgoliaOrder({
    events,
    result,
}: Prepared): Promise<EventResult> {
    if (events === null) {
        return result;
    }
    if (!mayLeave(OutsideService.Statistics)) {
        return { answer: EventAnswer.Never };
    }
    const { appId, enabled, searchKey } = await readSettings(
        SettingGroup.Search,
    );
    if (!enabled || appId === '' || searchKey === '') {
        return { answer: EventAnswer.Later };
    }
    try {
        await insightsClient(appId, searchKey, undefined, {
            timeouts: INSIGHTS_TIMES,
        }).pushEvents({ events });
    } catch (error) {
        const refused = RefusedByAlgolia.safeParse(error);
        const status = refused.success ? refused.data.status : undefined;
        return {
            answer:
                status !== undefined && REFUSED_FOR_GOOD.has(status)
                    ? EventAnswer.Wrong
                    : EventAnswer.TryAgain,
            status,
        };
    }
    return { answer: EventAnswer.Sent, fingerprint: fingerprintOf(events) };
}

export async function sendAlgoliaOrder(
    scope: MedusaContainer,
    input: AlgoliaOrderInput,
): Promise<EventResult> {
    return pushAlgoliaOrder(await prepareAlgoliaOrder(scope, input));
}
