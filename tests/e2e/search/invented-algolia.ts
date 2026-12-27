import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { Page, Request, Route } from '@playwright/test';
import { z } from 'zod';

import { dishPage } from '../menu/shop-data.ts';

const ADDRESS = /^https:\/\/[^/]*(?:algolia\.(?:net|io)|algolianet\.com)\//;
const EVENTS = 'insights.';
const LIST = {
    appId: 'VERZONNEN',
    listName: 'verzonnen_site',
    searchKey: 'verzonnen-sleutel',
} as const;
const QUESTION_NUMBER = 'a'.repeat(32);
const NO_LIST = '"list":null';
const OPEN_TO_ALL = { 'access-control-allow-origin': '*' } as const;

function inPage(text: string): string {
    return text.replaceAll('"', String.raw`\"`);
}

function withList(text: string): string {
    const list = `"list":${JSON.stringify(LIST)}`;
    return text
        .replaceAll(NO_LIST, () => list)
        .replaceAll(inPage(NO_LIST), () => inPage(list));
}

function mayHoldList(request: Request): boolean {
    return (
        request.resourceType() === 'document' ||
        'next-action' in request.headers()
    );
}

export const State = { Off: 'off', On: 'on', Silent: 'silent' } as const;
export type State = (typeof State)[keyof typeof State];

const Question = z.object({
    analytics: z.boolean(),
    clickAnalytics: z.boolean(),
    hitsPerPage: z.number(),
    query: z.string(),
    userToken: z.string().optional(),
});
type Question = z.infer<typeof Question>;

const Questions = z.object({ requests: z.tuple([Question]) });
const Events = z.object({
    events: z.array(
        z.looseObject({
            eventName: z.string(),
            eventType: z.string(),
            objectIDs: z.array(z.string()),
            userToken: z.string(),
        }),
    ),
});
type SentEvent = z.infer<typeof Events>['events'][number];

export interface AlgoliaRecord {
    readonly excerpt: string;
    readonly group: string;
    readonly image: null;
    readonly objectID: string;
    readonly title: string;
    readonly url: string;
}

export function toRecords(dishes: readonly Dish[]): AlgoliaRecord[] {
    return dishes.map((dish) => ({
        excerpt: dish.text,
        group: 'products',
        image: null,
        objectID: dish.address,
        title: dish.name,
        url: dishPage(dish),
    }));
}

export class InventedAlgolia {
    public readonly events: SentEvent[] = [];
    public readonly questions: Question[] = [];
    public state: State = State.On;
    private readonly delays = new Map<string, Promise<void>>();

    public constructor(
        private readonly page: Page,
        private readonly records: readonly AlgoliaRecord[],
    ) {}

    public async start(): Promise<void> {
        await this.page.addInitScript(() => {
            Object.defineProperty(navigator, 'sendBeacon', {
                value: undefined,
            });
        });
        await this.page.route(ADDRESS, (route) => this.answer(route));
        await this.page.route(
            (address) => !address.pathname.startsWith('/_next/'),
            async (route) => {
                if (!mayHoldList(route.request())) {
                    await route.fallback();
                    return;
                }
                const response = await route.fetch();
                await route.fulfill({
                    body: withList(await response.text()),
                    response,
                });
            },
        );
    }

    public holdBack(word: string): () => void {
        const { promise, resolve }: PromiseWithResolvers<void> =
            Promise.withResolvers();
        this.delays.set(word, promise);
        return resolve;
    }

    public wordOf(request: Request): string | null {
        if (!ADDRESS.test(request.url())) {
            return null;
        }
        const asked = Questions.safeParse(request.postDataJSON());
        return asked.data?.requests[0].query ?? null;
    }

    public wasAsked(word: string): boolean {
        return this.questions.some(({ query }) => query === word);
    }

    private async answer(route: Route): Promise<void> {
        const request = route.request();
        if (new URL(request.url()).hostname.startsWith(EVENTS)) {
            this.events.push(...Events.parse(request.postDataJSON()).events);
            await route.fulfill({
                headers: OPEN_TO_ALL,
                json: { status: 200 },
            });
            return;
        }
        const [question] = Questions.parse(request.postDataJSON()).requests;
        this.questions.push(question);
        if (this.state === State.Silent) {
            return;
        }
        if (this.state === State.Off) {
            await route.abort('failed');
            return;
        }
        await this.delays.get(question.query);
        await route.fulfill({
            headers: OPEN_TO_ALL,
            json: { results: [this.resultsOf(question)] },
        });
    }

    private resultsOf({ clickAnalytics, hitsPerPage, query }: Question) {
        const word = query.toLowerCase();
        const hits = this.records
            .filter(({ excerpt, title }) =>
                `${title} ${excerpt}`.toLowerCase().includes(word),
            )
            .slice(0, hitsPerPage);
        return {
            hits: hits.map((hit) => ({
                ...hit,
                _highlightResult: {
                    title: {
                        matchedWords: [],
                        matchLevel: 'none',
                        value: hit.title,
                    },
                },
            })),
            hitsPerPage,
            index: LIST.listName,
            nbHits: hits.length,
            nbPages: 1,
            page: 0,
            params: '',
            processingTimeMS: 1,
            query,
            ...(clickAnalytics && { queryID: QUESTION_NUMBER }),
        };
    }
}
