import type { GlobalConfig } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access';
import { shopItem, ShopItemKind } from '~/content/fields/shop-items';
import { PackagesText } from '~/content/utilities/packages-page-texts';
import { usualText } from '~/content/utilities/usual-text';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const packagesPage: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'De pagina met alle pakketten. Schrijf [winkel] of [plaats], dan vult de site de naam van de winkel of de plaats in. Laat je een tekst leeg, dan gebruikt de site de standaardtekst.',
    },
    fields: [
        {
            admin: {
                description:
                    'De grote kop bovenaan de pagina, en de titel in Google.',
            },
            defaultValue: usualText(
                ({ pages }) => pages.packages[PackagesText.Title],
            ),
            label: 'Titel',
            localized: true,
            name: PackagesText.Title,
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de titel.', rows: 4 },
            defaultValue: usualText(
                ({ pages }) => pages.packages[PackagesText.Text],
            ),
            label: 'Tekst',
            localized: true,
            name: PackagesText.Text,
            type: 'textarea',
        },
        {
            admin: { description: 'Staat boven de soorten gerechten.' },
            defaultValue: usualText(
                ({ pages }) => pages.packages[PackagesText.Question],
            ),
            label: 'Vraag boven de soorten',
            localized: true,
            name: PackagesText.Question,
            type: 'text',
        },
        {
            admin: {
                description:
                    'Niet zichtbaar op de pagina. Google toont deze tekst onder de titel. Houd hem onder de 160 tekens.',
                rows: 3,
            },
            defaultValue: usualText(
                ({ pages }) => pages.packages[PackagesText.GoogleText],
            ),
            label: 'Omschrijving voor Google',
            localized: true,
            name: PackagesText.GoogleText,
            type: 'textarea',
        },
        shopItem({
            description:
                'Niet zichtbaar op de pagina. De vierkante foto van dit pakket staat erbij als iemand de pagina deelt. Leeg: de standaardfoto.',
            kind: ShopItemKind.Package,
            label: 'Foto van pakket',
            name: 'photoOfPackage',
        }),
    ],
    label: 'Pakkettenpagina',
    slug: 'packages-page',
    versions: GLOBAL_VERSIONS,
};
