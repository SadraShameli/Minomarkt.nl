import aa from 'search-insights';

import { ConsentKind, isAllowed, onChoiceSaved } from '~/scripts/utils';

enum InsightsEventName {
    Viewed = 'Result Viewed',
    Clicked = 'Result Clicked',
}

const USER_TOKEN_COOKIE = '_ALGOLIA';
const ATTRIBUTION_COOKIE = 'mino_algolia_attribution';
const ATTRIBUTION_TTL_SECONDS = 14 * 24 * 60 * 60;
const ATTRIBUTION_MAX_ENTRIES = 20;

interface AttributionEntry {
    q: string;
    i: string;
    t: number;
}

type AttributionMap = Record<string, AttributionEntry>;

interface InsightsClick {
    indexName: string;
    objectId: string;
    position: number;
    queryId: string | null;
    attributable: boolean;
}

function readCookie(name: string): string | null {
    const prefix = `${name}=`;
    const match = document.cookie
        .split('; ')
        .find((part) => part.startsWith(prefix));

    return match === undefined ? null : match.slice(prefix.length);
}

function isAttributionEntry(value: unknown): value is AttributionEntry {
    return (
        typeof value === 'object' &&
        value !== null &&
        'q' in value &&
        typeof value.q === 'string' &&
        'i' in value &&
        typeof value.i === 'string' &&
        't' in value &&
        typeof value.t === 'number'
    );
}

function readAttribution(): AttributionMap {
    const raw = readCookie(ATTRIBUTION_COOKIE);
    if (raw === null) {
        return {};
    }

    try {
        const parsed: unknown = JSON.parse(decodeURIComponent(raw));
        if (typeof parsed !== 'object' || parsed === null) {
            return {};
        }

        const map: AttributionMap = {};
        for (const key of Object.keys(parsed)) {
            const entry: unknown = Reflect.get(parsed, key);
            if (isAttributionEntry(entry)) {
                map[key] = entry;
            }
        }

        return map;
    } catch {
        return {};
    }
}

function writeAttribution(map: AttributionMap): void {
    const newest = Object.entries(map)
        .sort(([, a], [, b]) => b.t - a.t)
        .slice(0, ATTRIBUTION_MAX_ENTRIES);
    const value = encodeURIComponent(
        JSON.stringify(Object.fromEntries(newest)),
    );

    document.cookie = `${ATTRIBUTION_COOKIE}=${value}; max-age=${ATTRIBUTION_TTL_SECONDS}; path=/; SameSite=Lax`;
}

export class AlgoliaInsights {
    private initialized = false;

    public constructor(
        private readonly appId: string,
        private readonly apiKey: string,
    ) {
        onChoiceSaved(() => this.followChoice());
        this.followChoice();
    }

    public userToken(): string | undefined {
        return this.initialized
            ? (readCookie(USER_TOKEN_COOKIE) ?? undefined)
            : undefined;
    }

    public viewed(indexName: string, objectIds: readonly string[]): void {
        if (!this.initialized || objectIds.length === 0) {
            return;
        }

        aa('viewedObjectIDs', {
            eventName: InsightsEventName.Viewed,
            index: indexName,
            objectIDs: [...objectIds],
        });
    }

    public clicked(click: InsightsClick): void {
        if (!this.initialized) {
            return;
        }

        if (click.queryId === null) {
            aa('clickedObjectIDs', {
                eventName: InsightsEventName.Clicked,
                index: click.indexName,
                objectIDs: [click.objectId],
            });

            return;
        }

        aa('clickedObjectIDsAfterSearch', {
            eventName: InsightsEventName.Clicked,
            index: click.indexName,
            objectIDs: [click.objectId],
            positions: [click.position],
            queryID: click.queryId,
        });

        if (click.attributable) {
            writeAttribution({
                ...readAttribution(),
                [click.objectId]: {
                    q: click.queryId,
                    i: click.indexName,
                    t: Date.now(),
                },
            });
        }
    }

    private followChoice(): void {
        const isMeasuring =
            window.MinoData.analytics.isMeasuring &&
            isAllowed(ConsentKind.Statistics);
        if (isMeasuring && !this.initialized) {
            aa('init', {
                appId: this.appId,
                apiKey: this.apiKey,
                useCookie: true,
            });
        }
        this.initialized = isMeasuring;
    }
}
