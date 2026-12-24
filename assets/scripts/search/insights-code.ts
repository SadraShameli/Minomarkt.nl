import { ConsentKind, isAllowed } from '~/scripts/utils';

type InsightsCode = typeof import('./algolia-insights');

export function insightsCode(): Promise<InsightsCode> | null {
    return window.MinoData.analytics.isMeasuring &&
        isAllowed(ConsentKind.Statistics)
        ? import('./algolia-insights')
        : null;
}
