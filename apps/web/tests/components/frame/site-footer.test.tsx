import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SiteFooter } from '~/components/frame/site-footer';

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
    kvk: '',
    legalName: 'Voorbeeldwinkel',
    logo: { address: '/logo.webp', alternativeText: '', id: '1' },
    phone: '0200001234',
    socials: [
        {
            icon: 'whatsapp',
            name: 'WhatsApp van de winkel',
            url: 'https://chat.example.test/',
        },
    ],
    vat: '',
};

vi.mock('next/navigation', () => ({ usePathname: () => '/menu/' }));
vi.mock('~/components/photo/photo', () => ({
    Photo: ({ photo }: { photo: { alternativeText: string } }) => (
        <span role="img" aria-label={photo.alternativeText} />
    ),
}));

beforeEach(() => {
    vi.setSystemTime('2027-01-09T12:00:00Z');
});

afterEach(() => {
    vi.useRealTimers();
});

function show(changed: Partial<ComponentProps<typeof SiteFooter>> = {}) {
    return render(
        <SiteFooter
            company={COMPANY}
            hours={null}
            largeLogo={COMPANY.logo}
            legalLinks={[]}
            links={[]}
            newsletter={{ text: '', title: 'Nieuwsbrief' }}
            newsletterForm={<p>Formulier</p>}
            partners={[
                { id: '1', link: null, name: 'Zonder link', picture: null },
            ]}
            routeAddress={null}
            shopName="Voorbeeldwinkel"
            showsSocials
            year="2027"
            {...changed}
        />,
    );
}

function titles(): (null | string)[] {
    return screen
        .getAllByRole('heading', { level: 2 })
        .map(({ textContent }) => textContent);
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('SiteFooter', () => {
    it('shows every part', () => {
        show();
        expect(titles()).toEqual([
            'Bezoek ons',
            'Contact',
            'Volg ons',
            'Pakketpunt',
            'Nieuwsbrief',
        ]);
        expect(
            screen.getByRole('img', { name: 'Voorbeeldwinkel' }),
        ).toBeTruthy();
    });

    it('takes away exactly the part of each switch', () => {
        show({ showsSocials: false });
        expect(titles()).not.toContain('Volg ons');
        expect(titles()).toHaveLength(4);
        document.body.replaceChildren();

        show({ partners: [] });
        expect(titles()).not.toContain('Pakketpunt');
        expect(titles()).toHaveLength(4);
        document.body.replaceChildren();

        show({ newsletter: null });
        expect(titles()).not.toContain('Nieuwsbrief');
        expect(screen.queryByText('Formulier')).toBeNull();
        document.body.replaceChildren();

        show({ largeLogo: null });
        expect(titles()).toHaveLength(5);
        expect(
            screen.queryByRole('img', { name: 'Voorbeeldwinkel' }),
        ).toBeNull();
    });

    it('shows a pin at a map and an arrow at an unknown link', () => {
        const url = 'https://kaart.example.test/';
        show({
            company: {
                ...COMPANY,
                socials: [
                    { icon: 'map', name: 'Kaart', url },
                    { icon: null, name: 'Elders', url: `${url}elders` },
                ],
            },
        });
        const signOf = (name: string) =>
            screen.getByRole('link', { name }).getHTML();
        expect(signOf('Kaart')).toContain('<svg');
        expect(signOf('Kaart')).not.toBe(signOf('Elders'));
    });

    it('stands without the company', () => {
        const { container } = show({ company: null });
        expect(titles()).toEqual(['Pakketpunt', 'Nieuwsbrief']);
        expect(container.textContent).toContain('© 2027 Voorbeeldwinkel');
    });

    it('shows WhatsApp once, as a round button', () => {
        show();
        expect(screen.getAllByRole('link', { name: /WhatsApp/ })).toHaveLength(
            1,
        );
    });
});
