import { ADDRESS_WORDS } from '@minomarkt/shared/address-words';
import {
    FILES_OF_THE_SITE,
    FOLDERS_WITHOUT_LANGUAGE,
} from '@minomarkt/shared/locale-path';
import { LOCALES } from '@minomarkt/shared/values/locale';

export const CHOICES = {
    addressWords: [
        ...LOCALES,
        ...FOLDERS_WITHOUT_LANGUAGE,
        ...FILES_OF_THE_SITE,
        ...Object.values(ADDRESS_WORDS)
            .flat()
            .flatMap((entry) => Object.values(entry)),
        'addresses',
        'callback',
        'challenge',
        'change-password',
        'clean-up',
        'details',
        'dishes',
        'gabarito-latin-ext.woff2',
        'gabarito-latin.woff2',
        'google',
        'leave',
        'logo.png',
        'measuring',
        'menu-book',
        'now',
        'ordering',
        'orders',
        'overview',
        'packages',
        'photos',
        'points',
        'refresh',
        'refusal',
        'requests',
        'search-pages',
        'start',
        'visitor',
        '~missing',
    ],
    hasWords: true,
} as const;
