import type { InsightsClient } from 'search-insights';

import {
    type AlgoliaMeasuring,
    followAlgoliaMeasuring,
} from '~/features/measuring';

import type { ListAtAlgolia } from './server/search-algolia';

const EventName = {
    Clicked: 'Result Clicked',
    Viewed: 'Result Viewed',
} as const;

type SearchKeys = Pick<ListAtAlgolia, 'appId' | 'searchKey'>;

export interface ShownResults {
    readonly ids: readonly string[];
    readonly listName: string;
}

export interface ClickedResult {
    readonly id: string;
    readonly isDish: boolean;
    readonly listName: string;
    readonly place: number;
    readonly queryNumber: string;
}

export interface SearchClicks {
    readonly noteClicked: (result: ClickedResult) => void;
    readonly noteShown: (results: ShownResults) => void;
    readonly readVisitorToken: () => string | null;
    readonly stop: () => void;
}

export function followSearchClicks({
    appId,
    searchKey: apiKey,
}: SearchKeys): SearchClicks {
    let measuring: AlgoliaMeasuring | null = null;
    let loading: Promise<InsightsClient> | null = null;

    function load(): Promise<InsightsClient> {
        loading ??= import('search-insights').then((code) => code.default);
        return loading;
    }

    function tell(send: (insights: InsightsClient) => void): void {
        if (measuring === null) {
            return;
        }
        load().then(
            (insights) => {
                if (measuring !== null) {
                    send(insights);
                }
            },
            () => {
                loading = null;
            },
        );
    }

    function follow(now: AlgoliaMeasuring | null): void {
        const wasMeasuring = measuring !== null;
        measuring = now;
        if (now !== null) {
            tell((insights) =>
                insights('init', {
                    apiKey,
                    appId,
                    useCookie: false,
                    userHasOptedOut: false,
                    userToken: now.visitorToken,
                }),
            );
        } else if (wasMeasuring) {
            void loading?.then(
                (insights) =>
                    insights('init', { apiKey, appId, userHasOptedOut: true }),
                () => null,
            );
        }
    }

    const stopFollowing = followAlgoliaMeasuring(true, follow);

    return {
        noteClicked: ({ id, isDish, listName, place, queryNumber }) => {
            if (isDish) {
                measuring?.keepClick({ dishId: id, listName, queryNumber });
            }
            tell((insights) => {
                void insights('clickedObjectIDsAfterSearch', {
                    eventName: EventName.Clicked,
                    index: listName,
                    objectIDs: [id],
                    positions: [place],
                    queryID: queryNumber,
                });
            });
        },
        noteShown: ({ ids, listName }) => {
            if (ids.length > 0) {
                tell((insights) => {
                    void insights('viewedObjectIDs', {
                        eventName: EventName.Viewed,
                        index: listName,
                        objectIDs: [...ids],
                    });
                });
            }
        },
        readVisitorToken: () => measuring?.visitorToken ?? null,
        stop: () => {
            measuring = null;
            stopFollowing();
        },
    };
}
