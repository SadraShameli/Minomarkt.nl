import {
    reportRouterTransition,
    startBrowserReports,
} from '@minomarkt/observability/browser-reports';

import {
    noteTransition,
    startRecording,
} from '~/features/error-reports/start-recording';
import { watchLeaving } from '~/lib/page-leaving';
import { watchBack } from '~/lib/use-back-closes';

watchBack();
watchLeaving();
void startBrowserReports(startRecording);

export function onRouterTransitionStart(address: string, kind: string): void {
    noteTransition(address);
    void reportRouterTransition(address, kind);
}
