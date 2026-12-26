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

const OUT_OF_GOOGLE_HELP =
    'Zet dit aan als Google en andere zoekmachines dit niet mogen tonen. Mensen met de link kunnen het gewoon openen.';

const title = MetaTitleField({ overrides: { label: 'Titel in Google' } });
const description = MetaDescriptionField({
    overrides: { label: 'Beschrijving in Google' },
});

export const seo = seoPlugin({
    collections: ['pages', 'articles', 'topics'],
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
        {
            admin: { description: OUT_OF_GOOGLE_HELP },
            defaultValue: false,
            label: 'Niet in Google',
            name: 'outOfGoogle',
            type: 'checkbox',
        },
    ],
});
