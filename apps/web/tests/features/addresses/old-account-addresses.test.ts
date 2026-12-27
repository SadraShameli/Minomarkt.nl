import {
    getRedirectUrl,
    unstable_getResponseFromNextConfig,
} from 'next/experimental/testing/server';
import { expect, it } from 'vitest';

import { OLD_ACCOUNT_ADDRESSES } from '~/features/addresses/old-account-addresses';

const SITE = 'https://example.test';

async function ask(address: string) {
    const answer = await unstable_getResponseFromNextConfig({
        nextConfig: { redirects: () => Promise.resolve(OLD_ACCOUNT_ADDRESSES) },
        url: `${SITE}${address}`,
    });
    return { status: answer.status, to: getRedirectUrl(answer) };
}

it.each([
    ['/account/orders/', '/account/bestellingen/'],
    ['/account/edit-account/', '/account/bewerken/'],
    ['/account/edit-address/', '/account/adres/'],
    ['/account/edit-address/facturatie/', '/account/adres/'],
    [
        '/account/lost-password/?key=invented&id=7&login=noor',
        '/account/wachtwoord-vergeten/?key=invented&id=7&login=noor',
    ],
    ['/account/view-order/1042/', '/account/bestelgegevens/1042/'],
    ['/account/view-order/evil/', '/account/bestellingen/'],
    ['/account/view-order/', '/account/bestellingen/'],
])('%s goes to %s in one step', async (before, after) => {
    expect(await ask(before)).toEqual({ status: 308, to: `${SITE}${after}` });
});

it('orders again from an old mail with number and key', async () => {
    const { status, to } = await ask(
        '/wp-admin/admin-post.php?action=mino_reorder&order_id=1042&key=wc_order_x',
    );
    const { pathname, searchParams } = new URL(to ?? '');
    expect(status).toBe(308);
    expect(pathname).toBe('/account/opnieuw/');
    expect(searchParams.get('key')).toBe('wc_order_x');
    expect(searchParams.get('order')).toBe('1042');
});

it.each([
    '',
    '?action=logout',
    '?action=mino_reorder',
    '?action=mino_reorder&order_id=1042',
    '?action=mino_reorder&order_id=x&key=wc_order_x',
    '?action=other&order_id=1042&key=wc_order_x',
])('goes nowhere with "%s"', async (question) => {
    const { to } = await ask(`/wp-admin/admin-post.php${question}`);
    expect(to).toBeNull();
});
