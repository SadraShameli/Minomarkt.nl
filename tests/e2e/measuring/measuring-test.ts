import type { BrowserContext, Page, Request, Route } from '@playwright/test';

import { readSetting } from '../fixtures/settings.ts';
import { inventVisitorAddress, test as base } from '../fixtures/shop.ts';
import { dishPage } from '../menu/shop-data.ts';
import {
    HIT_ADDRESS,
    LAST_CALL,
    MAPS_SCRIPT,
    MEASUREMENT_ID,
    RECORDER_SCRIPT,
    RECORDING_ADDRESS,
    REVIEWS_SCRIPT,
    TAG_SCRIPT,
} from './pretend-scripts.ts';

export const Outside = {
    Algolia: 'algolia',
    AlgoliaClicks: 'algolia_clicks',
    Clarity: 'clarity',
    Delivery: 'delivery',
    Maps: 'maps',
    Reviews: 'reviews',
    TagManager: 'tag_manager',
} as const;
export type Outside = (typeof Outside)[keyof typeof Outside];

export interface FoundDish {
    readonly id: string;
    readonly name: string;
    readonly url: string;
}

export const MAP_PAGE = '/winkel/';
export const SEARCH_LIST = 'proef_gerechten';

const SITE = new URL(readSetting('SITE_ADDRESS')).origin;
const HTML = 'text/html';
const FLIGHT = 'text/x-component';
const NOT_A_PAGE =
    /^\/(?:_next|account\/link\/open|admin|api|internal)(?:\/|$)/;
const SCRIPTS_IN_A_ROW =
    /"\]\)<\/script><script[^>]*>self\.__next_f\.push\(\[1,"/g;

const HOSTS: readonly (readonly [RegExp, Outside])[] = [
    [/^www\.googletagmanager\.com$/, Outside.TagManager],
    [/^www\.clarity\.ms$/, Outside.Clarity],
    [/^maps\.googleapis\.com$/, Outside.Maps],
    [/^apis\.google\.com$/, Outside.Reviews],
    [/^insights\.(?:[a-z]+\.)?algolia\.io$/, Outside.AlgoliaClicks],
    [/\.(?:algolia\.net|algolianet\.com)$/, Outside.Algolia],
];

const SCRIPTS = new Map<Outside, string>([
    [Outside.Clarity, RECORDER_SCRIPT],
    [Outside.Maps, MAPS_SCRIPT],
    [Outside.Reviews, REVIEWS_SCRIPT],
    [Outside.TagManager, TAG_SCRIPT],
]);

const CONSENT_SETTINGS =
    /(\\?")containerId\1:\1[^"\\]*\1,\1deliveryUrl\1:\1([^"\\]*)\1,\1mayMeasure\1:false,\1measurementId\1:\1[^"\\]*\1/g;
const EARLY_SETTINGS = /"measurementId":"[^"]*","privateParameters"/;
const MAP_SETTINGS = /(\\?")apiKey\1:\1\1,\1coordinates\1/g;
const SEARCH_SETTINGS = /(\\?")list\1:null,\1prices\1/g;
const REVIEW_SETTINGS = /(\\?")mayLeave\1:false,\1merchantId\1:\1[^"\\]*\1/g;

interface SentHit {
    readonly details: unknown;
    readonly name: string;
    readonly page: string;
    readonly referrer: string;
}

interface AskedService {
    readonly address: URL;
    readonly content: string;
    readonly service: Outside;
}

function asIfLive(text: string, address: string): string {
    const hasMapKey = new URL(address).pathname === MAP_PAGE;
    return text
        .replaceAll(
            CONSENT_SETTINGS,
            (_found, quote: string, delivery: string) =>
                `${quote}containerId${quote}:${quote}GTM-PROEF${quote},${quote}deliveryUrl${quote}:${quote}${delivery}${quote},${quote}mayMeasure${quote}:true,${quote}measurementId${quote}:${quote}${MEASUREMENT_ID}${quote}`,
        )
        .replaceAll(
            MAP_SETTINGS,
            hasMapKey
                ? '$1apiKey$1:$1verzonnen-sleutel$1,$1coordinates$1'
                : '$&',
        )
        .replaceAll(
            SEARCH_SETTINGS,
            (_found, quote: string) =>
                `${quote}list${quote}:{${quote}appId${quote}:${quote}PROEF${quote},${quote}listName${quote}:${quote}${SEARCH_LIST}${quote},${quote}searchKey${quote}:${quote}verzonnen${quote}},${quote}prices${quote}`,
        )
        .replaceAll(
            REVIEW_SETTINGS,
            '$1mayLeave$1:true,$1merchantId$1:$1123$1',
        );
}

function pageAsIfLive(html: string, address: string): string {
    const whole = html.replaceAll(SCRIPTS_IN_A_ROW, '');
    if (whole.search(CONSENT_SETTINGS) === -1 || !EARLY_SETTINGS.test(whole)) {
        throw new Error(`${address} has no settings for measuring.`);
    }
    return asIfLive(whole, address).replace(
        EARLY_SETTINGS,
        () => `"measurementId":"${MEASUREMENT_ID}","privateParameters"`,
    );
}

function isPage(request: Request): boolean {
    const { origin, pathname } = new URL(request.url());
    return (
        origin === SITE &&
        request.method() === 'GET' &&
        !NOT_A_PAGE.test(pathname) &&
        (request.resourceType() === 'document' ||
            request.headers().rsc !== undefined)
    );
}

export class PretendServices {
    public isDown = false;
    public readonly asked: AskedService[] = [];
    public readonly hits: SentHit[] = [];
    public recordings = 0;
    private readonly visitorAddress = inventVisitorAddress();
    private isMapSilent = false;
    private isClosing = false;
    private readonly pendingPages = new Set<Promise<void>>();
    private readonly waitingMaps: (() => Promise<void>)[] = [];

    public constructor(
        public readonly found: FoundDish,
        private readonly deliveryUrl: string,
    ) {}

    public async connect(context: BrowserContext): Promise<void> {
        await context.route(/^https?:/, async (route) => {
            const request = route.request();
            if (isPage(request) && !this.isClosing) {
                const pending = this.answerPage(route);
                this.pendingPages.add(pending);
                try {
                    await pending;
                } finally {
                    this.pendingPages.delete(pending);
                }
            } else if (this.keeps(request)) {
                await this.answerService(route);
            } else {
                await route.fallback();
            }
        });
    }

    public async finish(): Promise<void> {
        this.isClosing = true;
        await Promise.all(this.pendingPages);
    }

    public countOf(service: Outside): number {
        return this.asked.filter((asked) => asked.service === service).length;
    }

    public detailsOf(name: string): unknown[] {
        return this.hits
            .filter((hit) => hit.name === name)
            .map(({ details }) => details);
    }

    public forget(): void {
        this.asked.length = 0;
        this.hits.length = 0;
        this.recordings = 0;
    }

    public async hearAll(page: Page): Promise<void> {
        await page.evaluate(async (address) => {
            await window.fetch(address, { mode: 'no-cors' });
        }, LAST_CALL);
    }

    public silenceMap(): void {
        this.isMapSilent = true;
    }

    public async answerMap(): Promise<void> {
        this.isMapSilent = false;
        await Promise.all(this.waitingMaps.splice(0).map((answer) => answer()));
    }

    private serviceOf({ hostname }: URL): Outside | null {
        const known = HOSTS.find(([host]) => host.test(hostname));
        return (
            known?.[1] ??
            (URL.canParse(this.deliveryUrl) &&
            new URL(this.deliveryUrl).hostname === hostname
                ? Outside.Delivery
                : null)
        );
    }

    private keeps(request: Request): boolean {
        const address = new URL(request.url());
        const { href } = address;
        if (href === LAST_CALL) {
            return true;
        }
        if (href.startsWith(HIT_ADDRESS)) {
            const read = (name: string): string =>
                address.searchParams.get(name) ?? '';
            this.hits.push({
                details: JSON.parse(read('details')) as unknown,
                name: read('en'),
                page: read('dl'),
                referrer: read('dr'),
            });
            return true;
        }
        if (href.startsWith(RECORDING_ADDRESS)) {
            this.recordings += 1;
            return true;
        }
        const service = this.serviceOf(address);
        if (service === null) {
            return false;
        }
        this.asked.push({
            address,
            content: request.postData() ?? '',
            service,
        });
        return true;
    }

    private async answerService(route: Route): Promise<void> {
        if (this.isDown) {
            await route.abort('blockedbyclient');
            return;
        }
        const service = this.serviceOf(new URL(route.request().url()));
        if (service === Outside.Maps && this.isMapSilent) {
            this.waitingMaps.push(() => this.answerScript(route, service));
            return;
        }
        if (service === Outside.Algolia) {
            await this.answerSearch(route);
            return;
        }
        if (service === Outside.Delivery) {
            await route.fulfill({ body: 'Verzonnen', contentType: HTML });
            return;
        }
        await this.answerScript(route, service);
    }

    private async answerScript(
        route: Route,
        service: Outside | null,
    ): Promise<void> {
        const script =
            route.request().resourceType() === 'script' && service !== null
                ? SCRIPTS.get(service)
                : undefined;
        await route.fulfill(
            script === undefined
                ? {
                      headers: { 'access-control-allow-origin': '*' },
                      json: {},
                  }
                : { body: script, contentType: 'text/javascript' },
        );
    }

    private async answerSearch(route: Route): Promise<void> {
        const { id, name, url } = this.found;
        await route.fulfill({
            headers: {
                'access-control-allow-headers': '*',
                'access-control-allow-origin': '*',
            },
            json: {
                results: [
                    {
                        hits: [
                            {
                                excerpt: 'Met een groene schijf',
                                group: 'products',
                                objectID: id,
                                title: name,
                                url,
                            },
                        ],
                        hitsPerPage: 8,
                        nbHits: 1,
                        nbPages: 1,
                        page: 0,
                        params: '',
                        processingTimeMS: 1,
                        query: 'burger',
                        queryID: 'a'.repeat(32),
                    },
                ],
            },
        });
    }

    private async answerPage(route: Route): Promise<void> {
        const request = route.request();
        const response = await route.fetch({
            headers: {
                ...(await request.allHeaders()),
                'x-forwarded-for': this.visitorAddress,
            },
            maxRedirects: 0,
        });
        const { 'content-type': type = '', ...headers } = response.headers();
        const isHtml = type.startsWith(HTML);
        if (response.status() >= 300 || !(isHtml || type.startsWith(FLIGHT))) {
            await route.fallback();
            return;
        }
        const text = await response.text().catch(() => null);
        if (text === null) {
            await route.abort();
            return;
        }
        delete headers['content-encoding'];
        delete headers['content-length'];
        await route.fulfill({
            body: (isHtml ? pageAsIfLive : asIfLive)(text, request.url()),
            headers: { ...headers, 'content-type': type },
            status: response.status(),
        });
    }
}

export const test = base.extend<{ services: PretendServices }>({
    services: async ({ context, menu, settings }, use) => {
        const dish = await menu.dish();
        const services = new PretendServices(
            { id: 'verzonnen_gerecht', name: dish.name, url: dishPage(dish) },
            settings.restaurant.deliveryUrl,
        );
        await services.connect(context);
        try {
            await use(services);
        } finally {
            await services.finish();
        }
    },
});

export { expect } from '../fixtures/shop.ts';
