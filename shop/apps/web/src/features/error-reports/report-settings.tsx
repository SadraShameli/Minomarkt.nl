import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';

import { readSettings } from '~/server/shop';

import { REPORT_SETTINGS_MARK } from './mark';

export async function ReportSettings() {
    if (!mayLeave(OutsideService.ErrorReports)) {
        return null;
    }
    const settings = await readSettings();
    if (isProblem(settings) || settings.errors.browserDsn === '') {
        return null;
    }
    const content = JSON.stringify({
        ...settings.errors,
        commit: process.env.SHOP_COMMIT || null,
    });
    return <meta content={content} name={REPORT_SETTINGS_MARK} />;
}
