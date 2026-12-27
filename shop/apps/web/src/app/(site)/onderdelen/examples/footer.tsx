import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { Weekday } from '@minomarkt/shared/values/order';

import { SiteFooter } from '~/components/frame/site-footer';
import { Button } from '~/components/ui/button';
import { Field, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import type { LinkView, LogoView } from '~/server/content';

const COMPANY: CompanyForSite = {
    address: {
        city: 'Voorbeeldstad',
        latitude: null,
        locality: '',
        longitude: null,
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    email: 'winkel@example.test',
    kvk: '12345678',
    legalName: 'Voorbeeldwinkel',
    logo: null,
    phone: '0200001234',
    socials: [
        {
            icon: 'instagram',
            name: 'Instagram',
            url: 'https://a.example.test/',
        },
        { icon: 'facebook', name: 'Facebook', url: 'https://b.example.test/' },
        { icon: 'whatsapp', name: 'WhatsApp', url: 'https://c.example.test/' },
    ],
    vat: 'NL000000000B00',
};

function linkTo(text: string, address: string): LinkView {
    return {
        address,
        id: null,
        kind: 'own_address',
        look: null,
        newTab: false,
        text,
    };
}

const LINKS = [
    linkTo('Eten bestellen', '/producten/'),
    linkTo('Pakketten', '/pakketten/'),
    linkTo('Menu', '/menu/'),
    linkTo('Catering', '/catering/'),
    linkTo('Winkel', '/winkel/'),
    linkTo('Contact', '/contact/'),
];
const LEGAL = [
    linkTo('Privacy', '/privacybeleid/'),
    linkTo('Voorwaarden', '/algemene-voorwaarden/'),
    linkTo('Cookies', '/cookies/'),
];
const HOURS = Object.values(Weekday).map((weekday) => ({
    closed: false,
    closes: '21:00',
    opens: '12:00',
    weekday,
}));

function logoOf(id: string, name: string, opacity: number): LogoView {
    const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="48"><rect width="120" height="48" fill-opacity="${opacity}"/><circle cx="60" cy="24" r="12"/></svg>`;
    return {
        id,
        link: id === '1' ? linkTo(name, 'https://d.example.test/') : null,
        name,
        picture: {
            address: `data:image/svg+xml,${encodeURIComponent(drawing)}`,
            alternativeText: '',
            height: 48,
            id,
            width: 120,
        },
    };
}

export function FooterExample() {
    return (
        <div className="-mx-gutter">
            <SiteFooter
                company={COMPANY}
                hours={{ days: HOURS, now: new Date().toISOString() }}
                largeLogo={COMPANY.logo}
                legalLinks={LEGAL}
                links={LINKS}
                newsletter={{
                    text: 'Nieuwe gerechten en acties in je mail.',
                    title: 'Nieuwsbrief',
                }}
                newsletterForm={
                    <Field>
                        <FieldLabel>E-mailadres</FieldLabel>
                        <div className="flex gap-space-10">
                            <Input type="email" />
                            <Button>Aanmelden</Button>
                        </div>
                    </Field>
                }
                partners={[
                    logoOf('1', 'DHL', 0.3),
                    logoOf('2', 'Partner', 0.1),
                ]}
                routeAddress="https://e.example.test/"
                shopName="Voorbeeldwinkel"
                showsSocials
                year="2027"
            />
        </div>
    );
}
