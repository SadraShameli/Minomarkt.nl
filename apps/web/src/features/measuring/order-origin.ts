import type { OrderOrigin } from '@minomarkt/shared/shapes/measuring';
import { LONGEST_ORIGIN_DETAIL } from '@minomarkt/shared/values/measuring';
import { OrderSource } from '@minomarkt/shared/values/order';
import { ConsentKind } from '@minomarkt/shared/values/people';
import * as z from 'zod/mini';

import {
    readConsent,
    readCookie,
    readJsonCookie,
    runsUntilRefused,
    UNTIL_BROWSER_CLOSES,
    writeCookie,
} from '~/features/consent/choice';
import { onConsentChange } from '~/features/consent/consent';

import { isPrivateAddress } from './private-address';

export const ORIGIN_COOKIE = 'mino_origin';

const ArrivalKind = {
    Ad: 'ad',
    Campaign: 'campaign',
    Search: 'search',
    Site: 'site',
    Direct: 'direct',
} as const;

const part = z.string().check(z.maxLength(LONGEST_ORIGIN_DETAIL));

const Arrival = z.object({
    kind: z.enum(ArrivalKind),
    source: part,
    medium: part,
    campaign: part,
    host: part,
});
type Arrival = z.infer<typeof Arrival>;

const DIRECT: Arrival = {
    kind: ArrivalKind.Direct,
    source: '',
    medium: '',
    campaign: '',
    host: '',
};

const AD_PARAMETER = 'gclid';
const CAMPAIGN_START = 'utm_';
const DETAIL_SEPARATOR = ' / ';
const GOOGLE = 'google';
const GOOGLE_BUSINESS_MEDIUMS = new Set(['gbp', 'maps', 'local']);
const GOOGLE_ADS_MEDIUMS = new Set(['cpc', 'ppc', 'paid', 'ads']);
const EMAIL_MEDIUM = 'email';
const GOOGLE_SIGN_IN_HOST = 'accounts.google.com';

const CAMPAIGN_SOURCES = new Map<string, OrderSource>([
    ['qr', OrderSource.QrCode],
    ['instagram', OrderSource.Instagram],
    ['ig', OrderSource.Instagram],
    ['facebook', OrderSource.Facebook],
    ['fb', OrderSource.Facebook],
    ['tiktok', OrderSource.TikTok],
]);

const SITE_SOURCES: readonly (readonly [string, OrderSource])[] = [
    ['instagram.com', OrderSource.Instagram],
    ['facebook.com', OrderSource.Facebook],
    ['fb.com', OrderSource.Facebook],
    ['fb.me', OrderSource.Facebook],
    ['tiktok.com', OrderSource.TikTok],
];

const SEARCH_ENGINES: readonly (readonly [string, RegExp])[] = [
    [GOOGLE, /^(?:www\.)?google\.(?:com?\.)?[a-z]{2,3}$/],
    [GOOGLE, /^com\.google\.android\.googlequicksearchbox$/],
    ['bing', /^(?:[a-z]+\.)?bing\.com$/],
    ['duckduckgo', /^(?:[a-z]+\.)?duckduckgo\.com$/],
    ['ecosia', /^(?:www\.)?ecosia\.org$/],
    ['yahoo', /^(?:[a-z.]+\.)?search\.yahoo\.com$/],
    ['startpage', /^(?:[a-z0-9-]+\.)?startpage\.com$/],
    ['brave', /^search\.brave\.com$/],
    ['qwant', /^(?:[a-z]+\.)?qwant\.com$/],
    ['yandex', /^(?:www\.)?yandex\.[a-z.]{2,6}$/],
    ['ask', /^(?:www\.)?ask\.com$/],
    ['aol', /^search\.aol\.com$/],
];

function clip(text: string): string {
    return text.trim().slice(0, LONGEST_ORIGIN_DETAIL);
}

function withoutWww(host: string): string {
    return host.replace(/^www\./, '');
}

function campaignOf({ searchParams }: URL): Arrival | null {
    const hasAd = searchParams.has(AD_PARAMETER);
    const hasCampaign = [...searchParams].some(
        ([name, value]) =>
            name.startsWith(CAMPAIGN_START) && value.trim() !== '',
    );
    if (!hasAd && !hasCampaign) {
        return null;
    }
    const valueOf = (name: string): string =>
        clip(searchParams.get(`${CAMPAIGN_START}${name}`) ?? '');
    return {
        kind: hasAd ? ArrivalKind.Ad : ArrivalKind.Campaign,
        source: valueOf('source'),
        medium: valueOf('medium'),
        campaign: valueOf('campaign'),
        host: '',
    };
}

function siteBefore(referrer: string, ownHost: string): Arrival | null {
    const host = URL.canParse(referrer)
        ? new URL(referrer).hostname.toLowerCase()
        : '';
    if (
        host === '' ||
        host === GOOGLE_SIGN_IN_HOST ||
        withoutWww(host) === withoutWww(ownHost)
    ) {
        return null;
    }
    const engine = SEARCH_ENGINES.find(([, hosts]) => hosts.test(host));
    return engine
        ? { ...DIRECT, kind: ArrivalKind.Search, source: engine[0] }
        : { ...DIRECT, kind: ArrivalKind.Site, host: clip(host) };
}

function rememberArrival(): void {
    const address = window.location.href;
    if (
        isPrivateAddress(address) ||
        !runsUntilRefused(ConsentKind.Statistics)
    ) {
        return;
    }
    const page = new URL(address);
    const arrival =
        campaignOf(page) ?? siteBefore(document.referrer, page.hostname);
    if (arrival === null && readArrival(document.cookie) !== null) {
        return;
    }
    writeCookie(
        ORIGIN_COOKIE,
        encodeURIComponent(JSON.stringify(arrival ?? DIRECT)),
        UNTIL_BROWSER_CLOSES,
    );
}

export function followOrigin(): () => void {
    rememberArrival();
    return onConsentChange(() => {
        if (readCookie(document.cookie, ORIGIN_COOKIE) === null) {
            rememberArrival();
        }
    });
}

function readArrival(cookies: string): Arrival | null {
    const kept = Arrival.safeParse(readJsonCookie(cookies, ORIGIN_COOKIE));
    return kept.success ? kept.data : null;
}

function detailOf(...parts: readonly string[]): string {
    return clip(parts.filter(Boolean).join(DETAIL_SEPARATOR));
}

function campaignSource({ kind, medium, source }: Arrival): OrderSource {
    const from = source.toLowerCase();
    const by = medium.toLowerCase();
    if (from === GOOGLE && GOOGLE_BUSINESS_MEDIUMS.has(by)) {
        return OrderSource.GoogleBusiness;
    }
    if (
        kind === ArrivalKind.Ad ||
        (from === GOOGLE && GOOGLE_ADS_MEDIUMS.has(by))
    ) {
        return OrderSource.GoogleAds;
    }
    return (
        CAMPAIGN_SOURCES.get(from) ??
        (by === EMAIL_MEDIUM ? OrderSource.Email : OrderSource.Campaign)
    );
}

function siteSource(host: string): OrderSource {
    const known = SITE_SOURCES.find(
        ([site]) => host === site || host.endsWith(`.${site}`),
    );
    return known?.[1] ?? OrderSource.Referral;
}

export function readOrderOrigin(cookies: string): OrderOrigin {
    const arrival = runsUntilRefused(
        ConsentKind.Statistics,
        readConsent(cookies),
    )
        ? readArrival(cookies)
        : null;
    if (arrival === null) {
        return { source: OrderSource.Unknown, detail: '' };
    }
    const { campaign, host, kind, medium, source } = arrival;
    switch (kind) {
        case ArrivalKind.Ad:
        case ArrivalKind.Campaign: {
            const matched = campaignSource(arrival);
            return {
                source: matched,
                detail:
                    matched === OrderSource.Campaign
                        ? detailOf(source, medium, campaign)
                        : detailOf(medium, campaign),
            };
        }
        case ArrivalKind.Search: {
            return { source: OrderSource.SearchEngine, detail: source };
        }
        case ArrivalKind.Site: {
            return { source: siteSource(host), detail: host };
        }
        case ArrivalKind.Direct: {
            return { source: OrderSource.Direct, detail: '' };
        }
    }
}
