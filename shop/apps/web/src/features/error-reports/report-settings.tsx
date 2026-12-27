import { environment } from '~/environment';

import { REPORT_SETTINGS_MARK } from './mark';
import { readReportSettings } from './read-report-settings';

export async function ReportSettings() {
    const settings = await readReportSettings();
    if (settings === null) {
        return null;
    }
    const content = JSON.stringify({
        ...settings,
        commit: environment.SHOP_COMMIT ?? null,
    });
    return <meta content={content} name={REPORT_SETTINGS_MARK} />;
}
