import type { GlobalConfig } from 'payload';

import { errorPages } from '~/content/globals/error-pages';
import { footer } from '~/content/globals/footer';
import { offersPage } from '~/content/globals/offers-page';
import { packagesPage } from '~/content/globals/packages-page';
import { pageLinks } from '~/content/globals/page-links';
import { site } from '~/content/globals/site';

export const globals: GlobalConfig[] = [
    errorPages,
    footer,
    offersPage,
    packagesPage,
    pageLinks,
    site,
];
