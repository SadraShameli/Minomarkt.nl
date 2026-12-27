import {
    makeReportOptions,
    ReportSide,
} from '@minomarkt/observing/report-options';
import { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { ConsentKind } from '@minomarkt/shared/values/people';
import {
    captureException,
    captureRouterTransitionStart,
    init,
} from '@sentry/nextjs';
import { z } from 'zod';

import { beforeStatisticsStop, whenAllowed } from '~/features/consent';
import { isPrivateAddress } from '~/features/measuring';

import { REPORTS_ADDRESS } from './mark';
import { Recording } from './recording';

const PageSettings = SiteSettings.shape.errors.extend({
    commit: z.string().nullable(),
});

function readPageSettings(content: string): z.infer<typeof PageSettings> {
    return PageSettings.parse(JSON.parse(content));
}

export function startInBrowser(
    content: string,
    waiting: readonly unknown[],
    start = init,
): (address: string, kind: string) => void {
    const { commit, errorReplays, sessionReplays, ...settings } =
        readPageSettings(content);
    const client = start({
        ...makeReportOptions({
            commit: commit ?? undefined,
            program: 'browser',
            readSettings: () => ({
                ...settings,
                enabled: true,
                sendPersonalData: false,
                serverDsn: '',
                serverTraces: 0,
            }),
            side: ReportSide.Browser,
        }),
        replaysOnErrorSampleRate: errorReplays,
        replaysSessionSampleRate: sessionReplays,
        tunnel: REPORTS_ADDRESS,
    });
    for (const error of waiting) {
        captureException(error);
    }
    const recording = new Recording((integration) =>
        client?.addIntegration(integration),
    );
    if (errorReplays > 0 || sessionReplays > 0) {
        whenAllowed(ConsentKind.Statistics, () => {
            if (!isPrivateAddress(window.location.href)) {
                recording.start();
            }
        });
        beforeStatisticsStop(() => recording.stop());
    }
    return (address, kind) => {
        if (isPrivateAddress(new URL(address, window.location.href).href)) {
            recording.stop();
        }
        captureRouterTransitionStart(address, kind);
    };
}
