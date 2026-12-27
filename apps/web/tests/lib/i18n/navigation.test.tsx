import type * as Navigation from '~/lib/i18n/navigation';

import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
    permanentRedirect: vi.fn(),
    redirect: vi.fn(),
    useParams: () => ({}),
    usePathname: () => '/tr/cart/',
    useRouter: () => ({}),
}));

const { Link } = await vi.importActual<typeof Navigation>(
    '~/lib/i18n/navigation',
);

it.each([
    ['/cart/', '/tr/cart/'],
    ['/', '/tr'],
    ['/api/media/file/kaart.pdf', '/api/media/file/kaart.pdf'],
    ['tel:+31200000000', 'tel:+31200000000'],
    ['#gerechten', '#gerechten'],
])('a link to %s goes to %s', (address, goal) => {
    render(withMessages('tr', <Link href={address}>Verder</Link>));
    expect(screen.getByText('Verder').getAttribute('href')).toBe(goal);
});
