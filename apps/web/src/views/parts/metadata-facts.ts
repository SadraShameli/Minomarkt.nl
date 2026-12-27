import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { environment } from '~/environment';
import type { MetadataFacts } from '~/features/findability';
import { readSite } from '~/server/content/site';
import { readSettings } from '~/server/shop';

const NO_PLACE = { city: '', locality: '' } as const;

export async function readMetadataFacts(): Promise<MetadataFacts> {
    const [settings, site] = await Promise.all([readSettings(), readSite()]);
    return {
        locale: await getLocale(),
        place: isProblem(settings) ? NO_PLACE : settings.company.address,
        site,
        siteAddress: environment.SITE_ADDRESS,
    };
}
