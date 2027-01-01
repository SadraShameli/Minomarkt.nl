import { startFigures } from '@minomarkt/observability/figures';
import { startLogLines } from '@minomarkt/observability/log-lines';
import { startProfiles } from '@minomarkt/observability/profiles';
import { watchRequests } from '@minomarkt/observability/requests';
import { startSiteTraces } from '@minomarkt/observability/site-traces';

import { requestRoute } from './request-route';

const PROGRAM = 'web';

export async function startTelemetry(): Promise<void> {
    startLogLines(PROGRAM);
    await startFigures(PROGRAM);
    watchRequests(({ address, status }) => requestRoute(address, status));
    startProfiles(PROGRAM);
    startSiteTraces(PROGRAM);
}
