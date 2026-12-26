import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { readSiteSettings } from '../../../../workflows/settings/read/site-settings.ts';

export async function GET(
    { scope }: MedusaRequest,
    response: MedusaResponse<SiteSettings>,
): Promise<void> {
    response.json(await readSiteSettings(scope));
}
