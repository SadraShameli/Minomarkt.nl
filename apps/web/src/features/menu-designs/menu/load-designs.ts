import 'server-only';

import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { getLocale, getTranslations } from 'next-intl/server';

import { cleanName } from '~/content/fields/address';
import { environment } from '~/environment';
import {
    type DesignSettings,
    type DesignValues,
    type KnownItems,
    readDesignValues,
} from '~/features/menu-designs/design-fields';
import type { DesignKey } from '~/features/menu-designs/designs/design';
import { DESIGN_SETTINGS } from '~/features/menu-designs/designs/design-settings';
import { messagesIn } from '~/lib/i18n/messages';
import {
    type MenuDesignView,
    readMenuDesigns,
} from '~/server/content/menu-designs';
import { readMenu, readSettings } from '~/server/shop';

import { knownItems, type MenuData, toMenuData } from './menu-data';

export interface LoadedDesign {
    readonly address: string;
    readonly id: Id;
    readonly key: DesignKey;
    readonly name: string;
    readonly values: DesignValues<DesignSettings>;
}

export interface LoadedDesigns {
    readonly designs: readonly LoadedDesign[];
    readonly menu: MenuData;
}

export function designAddresses(names: readonly string[]): string[] {
    const taken = new Set<string>();
    return names.map((name) => {
        const start = cleanName(name) || 'ontwerp';
        let address = start;
        for (let number = 2; taken.has(address); number += 1) {
            address = `${start}-${number}`;
        }
        taken.add(address);
        return address;
    });
}

function toLoaded(
    { design, id, name, settings }: MenuDesignView,
    address: string,
    known: KnownItems,
    locale: Locale,
): LoadedDesign {
    return {
        address,
        id,
        key: design,
        name: name || messagesIn(locale).menuStarts.names[design],
        values: readDesignValues<DesignSettings>(
            DESIGN_SETTINGS[design],
            settings,
            known,
            locale,
        ),
    };
}

export async function loadDesigns(): Promise<LoadedDesigns | Refusal> {
    const [menu, settings, views, locale, common, sheets] = await Promise.all([
        readMenu(),
        readSettings(),
        readMenuDesigns(),
        getLocale(),
        getTranslations('common'),
        getTranslations('menuSheets'),
    ]);
    if (isProblem(menu)) {
        return menu;
    }
    if (isProblem(settings)) {
        return settings;
    }
    const data = toMenuData(
        menu,
        settings,
        new URL(environment.SITE_ADDRESS).host,
        { common, locale, sheets },
    );
    const known = knownItems(data);
    const addresses = designAddresses(views.map(({ dutchName }) => dutchName));
    return {
        designs: views.map((view, index) =>
            toLoaded(view, addresses[index] ?? view.id, known, locale),
        ),
        menu: data,
    };
}
