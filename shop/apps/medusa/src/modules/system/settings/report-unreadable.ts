import { logger } from '@medusajs/framework/logger';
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
        const { SYSTEM_MODULE } = await import('../index.ts');
        if (!container.hasRegistration(SYSTEM_MODULE)) {
            reported.delete(service);
            return;
        }
        const { reportUnreadableKey } = await import(
            '../../../workflows/settings/report-unreadable-key.ts'
        );
        await reportUnreadableKey(container).run({ input: { service, day } });
    } catch (error) {
        reported.delete(service);
        logger.error(
            `The alert about the key of ${service} was not queued.`,
            error instanceof Error ? error : undefined,
        );
    }
}
