import { HeaderBar } from '~/components/frame/header-bar';
import type {
    NavigationItem,
    NavigationLink,
} from '~/components/frame/navigation';

import type { Example } from '~/app/(site)/onderdelen/example-list';

const HERE = '/onderdelen/';

const DISHES = [
    'Pizza',
    'Kapsalon',
    'Turkse pizza',
    'Wraps',
    'Schotels',
    'Burgers',
    'Calzone',
    'Snacks',
] as const;

function drawnPhoto(name: string, place: number) {
    const size = 20 + (place % 4) * 8;
    const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100"><rect width="100" height="100" fill-opacity=".2"/><circle cx="50" cy="50" r="${size}" fill-opacity=".5"/></svg>`;
    return {
        address: `data:image/svg+xml,${encodeURIComponent(picture)}`,
        alternativeText: name,
        height: 400,
        id: `voorbeeld-${name}`,
        width: 400,
    };
}

function linksTo(names: readonly string[]): NavigationLink[] {
    return names.map((name, place) => ({
        photo: drawnPhoto(name, place),
        title: name,
        url: place === 0 ? HERE : `/voorbeeld/${place}/`,
    }));
}

const EXAMPLE_ITEMS: readonly NavigationItem[] = [
    {
        id: 'panel-1',
        layout: 'dishes',
        links: linksTo(DISHES),
        overview: 'Bekijk alle gerechten',
        title: 'Bestellen',
        url: '/producten/',
    },
    {
        id: 'panel-2',
        layout: 'bundles',
        links: linksTo(['Feestpakket', 'Familiepakket', 'Lunchpakket']),
        overview: 'Bekijk alles',
        title: 'Pakketten',
        url: '/pakketten/',
    },
    {
        id: 'panel-3',
        layout: 'menu',
        links: linksTo([...DISHES, ...DISHES.map((name) => `${name} groot`)]),
        overview: 'Hele menukaart',
        title: 'Menu',
        url: '/menu/',
    },
    {
        id: 'panel-4',
        layout: 'shop',
        links: linksTo(['Winkel', 'Over ons', 'Contact']),
        overview: 'Bekijk alles',
        title: 'Onze winkel',
        url: '/winkel/',
    },
    {
        id: 'panel-5',
        layout: 'shop',
        links: [],
        overview: 'Bekijk alles',
        title: 'Catering',
        url: '/catering/',
    },
];

export const HeaderExample: Example = function HeaderExample() {
    return (
        <HeaderBar
            account="Account"
            cartCount={null}
            className="relative inset-x-auto top-auto scroll-mt-28 desktop:inset-x-auto desktop:top-auto"
            contactUrl="/contact/"
            items={EXAMPLE_ITEMS}
            logo="Voorbeeldwinkel"
            render={
                <div aria-label="Voorbeeld van de bovenbalk" role="group" />
            }
            search={null}
            shopName="Voorbeeldwinkel"
            visit={{
                address: 'Voorbeeldstraat 12 in Voorbeeldstad',
                hours: 'Elke dag eten afhalen van 16:00 tot 21:00',
            }}
        />
    );
};
