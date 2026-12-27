import type { GlobalConfig, RelationshipField } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access/global';
import { PAGE_LINKS } from '~/content/utilities/page-link-list';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const pageLinks: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'Kies welke pagina bij welke knop en welk ontwerp hoort. De homepage, catering en contact krijgen hun ontwerp van hun eigen blok. Je kunt alleen een pagina kiezen die live staat.',
    },
    fields: Object.entries(PAGE_LINKS).map(
        ([name, { help, label, usualAddress }]): RelationshipField => ({
            admin: {
                description: `${help} Leeg: de pagina met het adres /${usualAddress}/.`,
            },
            filterOptions: { _status: { equals: 'published' } },
            label,
            name,
            relationTo: 'pages',
            type: 'relationship',
        }),
    ),
    label: "Vaste pagina's",
    slug: 'page-links',
    versions: GLOBAL_VERSIONS,
};
