import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';

import {
    type BoardDesign,
    toBoardDesign,
} from '~/features/menu-designs/board/screens';
import type { DesignSettings } from '~/features/menu-designs/design-fields';
import {
    type Design,
    DesignKey,
    DesignPurpose,
    type DesignSource,
} from '~/features/menu-designs/designs/design';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';

import { DUTCH_MENU } from '../words-in';

const SOURCE: DesignSource<DesignSettings> = {
    menu: indexMenu(
        {
            business: {
                addressLine: '',
                deliveryService: '',
                deliveryUrl: '',
                email: '',
                locality: '',
                logo: null,
                name: '',
                openingGroups: [],
                phone: '',
                siteHost: '',
                storePhoto: null,
                streetAndCity: '',
            },
            categories: [],
            items: [],
        },
        DUTCH_MENU,
    ),
    t: DUTCH_MENU.sheets,
    values: {},
};

const TV: Design = {
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Classic,
    purpose: DesignPurpose.Tv,
    screens: () => [],
    size: 'tv',
};

const PRINT: Design = {
    format: SCREEN_FORMATS.a4Portrait,
    key: DesignKey.MenuCard,
    purpose: DesignPurpose.Print,
    screens: () => [],
    size: 'a4Portrait',
};

function sampleDesign(
    kind: Design,
    name: string,
    titles: readonly string[],
): BoardDesign {
    return toBoardDesign(
        { address: name.toLowerCase(), name },
        kind,
        SOURCE,
        titles.map((title, index) => ({
            content: null,
            key: String(index + 1),
            title,
        })),
        DEFAULT_LOCALE,
    );
}

export function tvDesign(name: string, ...titles: string[]): BoardDesign {
    return sampleDesign(TV, name, titles);
}

export function printDesign(name: string, ...titles: string[]): BoardDesign {
    return sampleDesign(PRINT, name, titles);
}

export function onlyDesign(
    name: string,
    kinds: readonly string[],
): BoardDesign {
    return sampleDesign({ ...PRINT, onlyKinds: () => kinds }, name, ['']);
}
