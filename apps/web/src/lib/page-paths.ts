import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Placed } from '@minomarkt/shared/placed';
import type {
    AddressBookOfMenu,
    LocalAddresses,
} from '@minomarkt/shared/shapes/catalogue';
import { type Locale, LOCALES } from '@minomarkt/shared/values/locale';

export type LocalPaths = Readonly<Partial<Record<Locale, string>>>;

export type PagePaths = { readonly nl: string } & LocalPaths;

export function mapPaths(
    { nl, ...others }: PagePaths,
    change: (path: string) => string,
): PagePaths {
    return {
        nl: change(nl),
        ...Object.fromEntries(
            LOCALES.flatMap((locale) => {
                const path = locale === 'nl' ? undefined : others[locale];
                return path === undefined ? [] : [[locale, change(path)]];
            }),
        ),
    };
}

export function pathsOfItem(
    { address, id }: { readonly address: string; readonly id: string },
    pathOf: (placed: Placed) => string,
    book: AddressBookOfMenu | undefined,
): PagePaths {
    const local: LocalAddresses = book?.current[id] ?? {};
    return mapPaths({ ...local, nl: address }, (word) =>
        pathOf({ address: word }),
    );
}

export function addressIn(paths: PagePaths, locale: Locale): string {
    return localizedPath(paths[locale] ?? paths.nl, locale);
}
