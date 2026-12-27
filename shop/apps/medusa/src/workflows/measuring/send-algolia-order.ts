import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { toEuros } from '@minomarkt/money';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { AlgoliaClick } from '@minomarkt/shared/shapes/measuring';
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
import { readSearchList } from '../search/read-search-list.ts';
import {
    EventAnswer,
    type EventResult,
    isTooOld,
    type KeptMeasuring,
    readKeptMeasuring,
    readRecord,
    wasSent,
} from './measured-orders.ts';
import {
    centsPerPiece,
    type PaidLine,
    readPaidOrder,
} from './order-items.ts';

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
export const INSIGHTS_TIMES = { connect: 2000, read: 5000, write: 5000 } as const;

const REFUSED_FOR_GOOD: ReadonlySet<number> = new Set([
    400, 404, 405, 413, 422,
]);

const RefusedByAlgolia = z.object({ status: z.number() });

type AlgoliaEvent = PurchasedObjectIDsAfterSearch;

type ClickedLine = {
    readonly line: PaidLine;
    readonly listName: string;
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

function clickedLines(
    lines: readonly PaidLine[],
    clicks: readonly AlgoliaClick[],
    listInUse: string,
): ClickedLine[] {
    return lines.map((line) => {
        const click = clicks.find(
            ({ dishId, listName, queryNumber }) =>
                dishId === line.dishId &&
                listName !== '' &&
                QUERY_NUMBER.test(queryNumber),
        );
        return {
            line,
            listName: click?.listName ?? listInUse,
            queryNumber: click?.queryNumber ?? null,
        };
    });
}

function inParts<Entry>(entries: readonly Entry[]): Entry[][] {
    return Array.from(
        { length: Math.ceil(entries.length / MOST_LINES) },
        (_, part) =>
            entries.slice(part * MOST_LINES, (part + 1) * MOST_LINES),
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
        clickedLines(lines, clicks, listInUse),
        ({ listName }) => listName,
    );
    return [...perList].flatMap(([index, entries]) =>
        inParts(entries).map((part) => ({
            ...PURCHASE,
            index,
            userToken: token,
            timestamp: moment.getTime(),
            objectIDs: part.map(({ line }) => line.dishId),
            objectData: part.map(({ line, queryNumber }) => ({
                price: eurosOf(
                    centsPerPiece(centsWithoutVat(line), line.pieces),
                ),
                quantity: line.pieces,
                ...(queryNumber && { queryID: queryNumber }),
            })),
            value: eurosOf(
                part.reduce(
                    (total, { line }) => total + centsWithoutVat(line),
                    0,
                ),
            ),
        })),
    );
}

export async function prepareAlgoliaOrder(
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
    const listInUse = await readSearchList(scope);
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
                : `${NAMELESS_TOKEN_START}${randomUUID()}`,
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

const prepareAlgoliaOrderStep = createStep(
    'prepare-algolia-order',
    async (input: AlgoliaOrderInput, { container }) =>
        new StepResponse(await prepareAlgoliaOrder(container, input)),
);

const pushAlgoliaOrderStep = createStep(
    'push-algolia-order',
    async (prepared: Prepared) =>
        new StepResponse(await pushAlgoliaOrder(prepared)),
);

export const sendAlgoliaOrder = createWorkflow(
    'send-algolia-order',
    (input: WorkflowData<AlgoliaOrderInput>) =>
        new WorkflowResponse(
            pushAlgoliaOrderStep(prepareAlgoliaOrderStep(input)),
        ),
);
