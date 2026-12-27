import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { languageOf } from '~/api/store/shop/visitor';
import { readSiteSettings } from '~/workflows/settings/read/site-settings';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse<SiteSettings>,
): Promise<void> {
    response.json(await readSiteSettings(request.scope, languageOf(request)));
}
