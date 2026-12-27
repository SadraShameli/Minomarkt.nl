import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import { environment } from '~/environment';
import type { MetadataFacts } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { readSite } from '~/server/content/site';
import { readSettings } from '~/server/shop';

const NO_PLACE = { city: '', locality: '' } as const;

export async function readMetadataFacts(): Promise<MetadataFacts> {
    const [settings, site] = await Promise.all([readSettings(), readSite()]);
    return {
        ...(await readInLanguage()),
        place: isProblem(settings) ? NO_PLACE : settings.company.address,
        site,
        siteAddress: environment.SITE_ADDRESS,
    };
}
