import type { LiteClient } from 'algoliasearch/lite';

import type { AlgoliaInsights } from './algolia-insights';

import { insightsCode } from './insights-code';

export interface AlgoliaConfig {
    appId: string;
    apiKey: string;
    indexName: string;
}

const clients = new Map<string, Promise<LiteClient>>();
const insights = new Map<string, Promise<AlgoliaInsights | null>>();

export function algoliaConfig(
    appId: string | undefined,
    apiKey: string | undefined,
    indexName: string | undefined,
): AlgoliaConfig | null {
    return appId && apiKey && indexName ? { appId, apiKey, indexName } : null;
}

export function clientFor(config: AlgoliaConfig): Promise<LiteClient> {
    const key = `${config.appId}:${config.apiKey}`;
    const existing = clients.get(key);
    if (existing) {
        return existing;
    }

    const created = import('algoliasearch/lite').then(({ liteClient }) =>
        liteClient(config.appId, config.apiKey),
    );
    clients.set(key, created);
    created.catch(() => clients.delete(key));

    return created;
}

async function loadInsights(
    code: NonNullable<ReturnType<typeof insightsCode>>,
    config: AlgoliaConfig,
): Promise<AlgoliaInsights | null> {
    try {
        const { AlgoliaInsights } = await code;

        return new AlgoliaInsights(config.appId, config.apiKey);
    } catch (error) {
        console.error('[Mino Search] Statistics could not be loaded', error);

        return null;
    }
}

export function insightsFor(
    config: AlgoliaConfig,
): Promise<AlgoliaInsights | null> {
    const key = `${config.appId}:${config.apiKey}`;
    const existing = insights.get(key);
    if (existing) {
        return existing;
    }
    const code = insightsCode();
    if (code === null) {
        return Promise.resolve(null);
    }

    const created = loadInsights(code, config);
    insights.set(key, created);
    void created.then((loaded) => {
        if (loaded === null) {
            insights.delete(key);
        }
    });

    return created;
}
