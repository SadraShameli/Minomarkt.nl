import type { MedusaContainer } from '@medusajs/framework/types';
import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PRINTING_MODULE } from '../../modules/printing/index.ts';
import type {
    PrintingService,
    StationRow,
} from '../../modules/printing/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

export function printingOf(scope: MedusaContainer): PrintingService {
    return scope.resolve<PrintingService>(PRINTING_MODULE);
}

export function settingsThatWork(
    settings: PrintingSettings,
    stations: readonly Pick<StationRow, 'id' | 'on' | 'paper'>[],
): PrintingSettings {
    const works = stations.some(
        ({ id, on, paper }) =>
            on && id === settings.stationId && paper === settings.paper,
    );
    return works
        ? settings
        : { ...settings, automaticRelease: false, stationId: null };
}

export async function readPrintSettings(
    scope: MedusaContainer,
): Promise<PrintingSettings> {
    const [settings, stations] = await Promise.all([
        readSettings(SettingGroup.Printing),
        printingOf(scope).listPrintStations({ on: true }),
    ]);
    return settingsThatWork(settings, stations);
}
