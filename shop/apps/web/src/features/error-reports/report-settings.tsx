import { mayLeave, OutsideService } from '@minomarkt/shared/mode';

import { readSettings } from '~/server/shop';

import { REPORT_SETTINGS_MARK } from './mark';

export async function ReportSettings() {
    if (!mayLeave(OutsideService.ErrorReports)) {
        return null;
    }
    const { errors } = await readSettings();
    if (errors.browserDsn === '') {
        return null;
    }
    const content = JSON.stringify({
        ...errors,
        commit: process.env.SHOP_COMMIT || null,
    });
    return <meta content={content} name={REPORT_SETTINGS_MARK} />;
}
