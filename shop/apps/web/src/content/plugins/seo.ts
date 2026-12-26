import { seoPlugin } from '@payloadcms/plugin-seo';
import {
    MetaDescriptionField,
    MetaTitleField,
} from '@payloadcms/plugin-seo/fields';

const TITLE_HELP =
    'De titel in Google en in het tabblad. Laat leeg om de titel van de pagina te gebruiken.';
const DESCRIPTION_HELP =
    'De tekst onder de titel in Google. Laat leeg om het begin van de tekst te gebruiken.';

function helpBelow(path: string, description: string) {
    return [
        {
            clientProps: { description, path },
            path: '@payloadcms/ui#FieldDescription',
        },
    ];
}

const title = MetaTitleField({ overrides: { label: 'Titel in Google' } });
const description = MetaDescriptionField({
    overrides: { label: 'Beschrijving in Google' },
});

export const seo = seoPlugin({
    collections: ['pages', 'articles'],
    fields: () => [
        {
            ...title,
            admin: {
                ...title.admin,
                components: {
                    ...title.admin?.components,
                    afterInput: helpBelow('meta.title', TITLE_HELP),
                },
            },
        },
        {
            ...description,
            admin: {
                ...description.admin,
                components: {
                    ...description.admin?.components,
                    afterInput: helpBelow(
                        'meta.description',
                        DESCRIPTION_HELP,
                    ),
                },
            },
        },
    ],
});
