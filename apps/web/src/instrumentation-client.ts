import {
    reportRouterTransition,
    startBrowserReports,
} from '@minomarkt/observability/browser-reports';

import {
    noteTransition,
    startRecording,
} from '~/features/error-reports/start-recording';

void startBrowserReports(startRecording);

export function onRouterTransitionStart(address: string, kind: string): void {
    noteTransition(address);
    void reportRouterTransition(address, kind);
}
