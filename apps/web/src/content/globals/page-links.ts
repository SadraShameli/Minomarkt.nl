import type { GlobalConfig, RelationshipField } from 'payload';

import { GLOBAL_ACCESS } from '~/content/access';
import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { GLOBAL_VERSIONS } from '~/content/utilities/versions';

export const pageLinks: GlobalConfig = {
    access: GLOBAL_ACCESS,
    admin: {
        description:
            'Kies welke pagina bij welke knop en welk ontwerp hoort. De homepage, catering en contact krijgen hun ontwerp van hun eigen blok. Je kunt alleen een pagina kiezen die live staat.',
    },
    fields: Object.values(PageLink).map(
        (link): RelationshipField => ({
            admin: {
                description: `${PAGE_LINKS[link].help} Leeg: de pagina met het adres ${USUAL_ADDRESSES[link]}.`,
            },
            filterOptions: { _status: { equals: 'published' } },
            label: PAGE_LINKS[link].label,
            name: link,
            relationTo: 'pages',
            type: 'relationship',
        }),
    ),
    label: "Vaste pagina's",
    slug: 'page-links',
    versions: GLOBAL_VERSIONS,
};
