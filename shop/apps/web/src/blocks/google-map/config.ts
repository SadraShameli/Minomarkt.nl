import type { Block, CheckboxField } from 'payload';

import { richText } from '~/content/fields/rich-text';
import { forPages } from '~/content/page-fields';

function shows(
    name: string,
    label: string,
    description: string,
): CheckboxField {
    return {
        admin: { description },
        defaultValue: true,
        label,
        name,
        type: 'checkbox',
    };
}

export const googleMap: Block = {
    slug: 'google-map',
    fields: forPages('google-map', [
        { label: 'Anker', name: 'anchor', type: 'text' },
        {
            admin: { description: 'De kop bij het adres en de kaart.' },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        richText({
            description: 'Staat onder de kop. Leeg: er staat geen tekst.',
            label: 'Tekst',
            name: 'text',
        }),
        shows(
            'showContent',
            'Titel en tekst tonen',
            'Uit: de kop en de tekst blijven weg.',
        ),
        shows(
            'showContact',
            'Contactgegevens tonen',
            'De lijst met adres, telefoon en e-mail. De gegevens zelf staan in het dashboard onder Instellingen.',
        ),
        shows(
            'showHours',
            'Openingstijden tonen',
            'De tabel met tijden. De tijden zelf staan in het dashboard onder Instellingen.',
        ),
        shows('showMap', 'Kaart tonen', 'De kaart van Google.'),
        shows(
            'showAddress',
            'Adres tonen',
            'Het adres in de contactgegevens.',
        ),
        shows(
            'showPhone',
            'Telefoon tonen',
            'Het telefoonnummer in de contactgegevens.',
        ),
        shows(
            'showEmail',
            'E-mail tonen',
            'Het e-mailadres in de contactgegevens.',
        ),
    ]),
    labels: { plural: 'Kaarten van Google', singular: 'Kaart van Google' },
};
