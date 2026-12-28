import type { Block } from 'payload';

import { richText } from '~/content/fields/rich-text';
import { toggle } from '~/content/fields/toggle';

export const googleMap: Block = {
    slug: 'google-map',
    fields: [
        { label: 'Anker', name: 'anchor', type: 'text' },
        {
            admin: { description: 'De kop bij het adres en de kaart.' },
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        richText({
            description: 'Staat onder de kop. Leeg: er staat geen tekst.',
            label: 'Tekst',
            name: 'text',
        }),
        toggle({
            description: 'Uit: de kop en de tekst blijven weg.',
            label: 'Titel en tekst tonen',
            name: 'showContent',
        }),
        toggle({
            description:
                'De lijst met adres, telefoon en e-mail. De gegevens zelf staan in het dashboard onder Instellingen.',
            label: 'Contactgegevens tonen',
            name: 'showContact',
        }),
        toggle({
            description:
                'De tabel met tijden. De tijden zelf staan in het dashboard onder Instellingen.',
            label: 'Openingstijden tonen',
            name: 'showHours',
        }),
        toggle({
            description: 'De kaart van Google.',
            label: 'Kaart tonen',
            name: 'showMap',
        }),
        toggle({
            description: 'Het adres in de contactgegevens.',
            label: 'Adres tonen',
            name: 'showAddress',
        }),
        toggle({
            description: 'Het telefoonnummer in de contactgegevens.',
            label: 'Telefoon tonen',
            name: 'showPhone',
        }),
        toggle({
            description: 'Het e-mailadres in de contactgegevens.',
            label: 'E-mail tonen',
            name: 'showEmail',
        }),
    ],
    labels: { plural: 'Kaarten van Google', singular: 'Kaart van Google' },
};
