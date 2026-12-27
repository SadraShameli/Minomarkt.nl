import { SocialIcon } from '@minomarkt/shared/shapes/site-settings';

export const company = {
    blocks: {
        address: 'Adres',
        branding: 'Huisstijl',
        company: 'Bedrijfsgegevens',
        contact: 'Contact',
        socials: 'Sociale media',
    },
    fields: {
        address: {
            city: { label: 'Plaats' },
            latitude: {
                fault: 'Vul een getal in van -90 tot 90.',
                label: 'Breedtegraad',
            },
            locality: { label: 'Winkelcentrum of buurt' },
            longitude: {
                fault: 'Vul een getal in van -180 tot 180.',
                label: 'Lengtegraad',
            },
            postcode: {
                fault: 'Vul 4 cijfers en 2 letters in.',
                label: 'Postcode',
            },
            street: { label: 'Adres' },
        },
        email: { fault: 'Dit e-mailadres klopt niet.', label: 'E-mailadres' },
        kvk: { fault: 'Vul 8 cijfers in.', label: 'KvK-nummer' },
        legalName: {
            hint: 'Staat op bonnen, facturen, bij het afrekenen en in de juridische teksten.',
            label: 'Naam bij de KvK',
        },
        logo: { label: 'Logo' },
        phone: {
            fault: 'Vul een Nederlands telefoonnummer in.',
            hint: 'We laten dit nummer ook met +31 zien.',
            label: 'Telefoon',
        },
        socials: {
            add: 'Link toevoegen',
            icon: {
                choices: {
                    [SocialIcon.Facebook]: 'Facebook',
                    [SocialIcon.Instagram]: 'Instagram',
                    [SocialIcon.LinkedIn]: 'LinkedIn',
                    [SocialIcon.Map]: 'Kaart',
                    [SocialIcon.Pinterest]: 'Pinterest',
                    [SocialIcon.Reddit]: 'Reddit',
                    [SocialIcon.Snapchat]: 'Snapchat',
                    [SocialIcon.Telegram]: 'Telegram',
                    [SocialIcon.TikTok]: 'TikTok',
                    [SocialIcon.Tripadvisor]: 'Tripadvisor',
                    [SocialIcon.Twitter]: 'Twitter',
                    [SocialIcon.Vimeo]: 'Vimeo',
                    [SocialIcon.WhatsApp]: 'WhatsApp',
                    [SocialIcon.X]: 'X',
                    [SocialIcon.YouTube]: 'YouTube',
                } satisfies Readonly<Record<SocialIcon, string>>,
                label: 'Icoon',
            },
            label: 'Sociale media',
            name: { label: 'Naam' },
            url: { fault: 'Begin de link met https://.', label: 'Link' },
        },
        vat: {
            fault: 'Vul NL, 9 cijfers, B en 2 cijfers in.',
            label: 'Btw-nummer',
        },
    },
    notices: {
        legalNameMissing:
            'De naam bij de KvK ontbreekt. Bonnen, facturen en juridische teksten kloppen pas als die is ingevuld.',
        vatMissing:
            'Het btw-nummer ontbreekt. Dat hoort op elke bon te staan.',
    },
};
