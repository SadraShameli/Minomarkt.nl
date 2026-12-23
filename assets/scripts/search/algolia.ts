import type { LiteClient } from 'algoliasearch/lite';

import { AlgoliaInsights } from '~/scripts/utils';

export interface AlgoliaConfig {
    appId: string;
    apiKey: string;
    indexName: string;
}

const clients = new Map<string, Promise<LiteClient>>();
const insights = new Map<string, AlgoliaInsights>();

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

export function insightsFor(config: AlgoliaConfig): AlgoliaInsights {
    const key = `${config.appId}:${config.apiKey}`;
    const existing = insights.get(key);
    if (existing) {
        return existing;
    }

    const created = new AlgoliaInsights(config.appId, config.apiKey);
    insights.set(key, created);

    return created;
}
