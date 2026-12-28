import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { readSettings } from './shop';

const ALL_OFF: SiteSettings['services'] = { addressSearch: false, sms: false };

export async function readServicesOn(): Promise<SiteSettings['services']> {
    const settings = await readSettings();
    return isProblem(settings) ? ALL_OFF : settings.services;
}
