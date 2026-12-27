import { logger } from '@medusajs/framework/logger';
import { captureError } from '@minomarkt/observability/logger';
import { dayOf } from '@minomarkt/shared/dates';
import type { OutsideService } from '@minomarkt/shared/mode';

const reported = new Map<OutsideService, string>();

export async function reportUnreadable(service: OutsideService): Promise<void> {
    const day = dayOf(new Date());
    if (reported.get(service) === day) {
        return;
    }
    reported.set(service, day);
    logger.error(`A stored key of ${service} cannot be read.`);
    try {
        const { container } = await import('@medusajs/framework');
        const { SYSTEM_MODULE } = await import('~/modules/system/index');
        if (!container.hasRegistration(SYSTEM_MODULE)) {
            reported.delete(service);
            return;
        }
        const { reportUnreadableKey } =
            await import('~/workflows/settings/report-unreadable-key');
        await reportUnreadableKey(container, { day, service });
    } catch (error) {
        reported.delete(service);
        captureError(
            new Error(`The alert about the key of ${service} was not queued`, {
                cause: error,
            }),
            { tag: 'settings' },
        );
    }
}
