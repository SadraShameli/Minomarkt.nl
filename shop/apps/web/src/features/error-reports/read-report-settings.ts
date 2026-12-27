import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { readSettings } from '~/server/shop';

export async function readReportSettings(): Promise<
    SiteSettings['errors'] | null
> {
    if (!mayLeave(OutsideService.ErrorReports)) {
        return null;
    }
    const settings = await readSettings();
    return isProblem(settings) || settings.errors.browserDsn === ''
        ? null
        : settings.errors;
}
