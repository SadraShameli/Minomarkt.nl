import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/nextjs';

export function startObserving(): void {
    startReports({ program: 'web', start: init });
}
