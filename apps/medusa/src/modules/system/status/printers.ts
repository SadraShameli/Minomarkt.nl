import type { MedusaContainer } from '@medusajs/framework/types';
import { addMinutes } from '@minomarkt/shared/dates';
import { JobState, type PaperLayout } from '@minomarkt/shared/values/order';

import { PRINTING_MODULE } from '~/modules/printing/index';
import type { PrintingService } from '~/modules/printing/service';

const SILENT_AFTER_MINUTES = 2;
const WAITING: readonly JobState[] = [
    JobState.Held,
    JobState.Queued,
    JobState.Claimed,
    JobState.Submitting,
];

export interface PrinterStatus {
    readonly id: string;
    readonly isOnline: boolean;
    readonly lastSeenAt: string | null;
    readonly message: string | null;
    readonly name: string;
    readonly paper: PaperLayout;
    readonly uncertain: number;
    readonly waiting: number;
}

export async function readPrinterStatus(
    scope: MedusaContainer,
): Promise<PrinterStatus[]> {
    const printing = scope.resolve<PrintingService>(PRINTING_MODULE);
    const found = await printing.listPrintStations(
        { on: true },
        { take: null },
    );
    const stations = found.toSorted((one, other) =>
        one.name.localeCompare(other.name, 'nl'),
    );
    const seenAfter = addMinutes(new Date(), -SILENT_AFTER_MINUTES);
    return Promise.all(
        stations.map(async (station) => {
            const count = async (states: readonly JobState[]) => {
                const [, number] = await printing.listAndCountPrintJobs(
                    { state: [...states], station_id: station.id },
                    { select: ['id'], take: 1 },
                );
                return number;
            };
            const [uncertain, waiting] = await Promise.all([
                count([JobState.Uncertain]),
                count(WAITING),
            ]);
            const seenAt =
                station.last_seen_at === null
                    ? null
                    : new Date(station.last_seen_at);
            return {
                id: station.id,
                isOnline: seenAt !== null && seenAt >= seenAfter,
                lastSeenAt: seenAt?.toISOString() ?? null,
                message: station.message,
                name: station.name,
                paper: station.paper,
                uncertain,
                waiting,
            };
        }),
    );
}
