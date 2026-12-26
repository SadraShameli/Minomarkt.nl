import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { GET as editAccount } from '~/app/(site)/account/edit-account/route';
import { GET as editAddress } from '~/app/(site)/account/edit-address/[[...kind]]/route';
import { GET as lostPassword } from '~/app/(site)/account/lost-password/route';
import { GET as orders } from '~/app/(site)/account/orders/route';
import { GET as viewOrder } from '~/app/(site)/account/view-order/[number]/route';
import { GET as adminPost } from '~/app/wp-admin/admin-post.php/route';

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://example.test' },
}));

const SITE = 'https://example.test';

function ask(path: string): NextRequest {
    return new NextRequest(`${SITE}${path}`);
}

function stepOf({ headers, status }: Response) {
    return {
        referrer: headers.get('referrer-policy'),
        status,
        to: headers.get('location'),
    };
}

function permanentStepTo(path: string) {
    return { referrer: 'no-referrer', status: 308, to: `${SITE}${path}` };
}

describe('an old address of the account', () => {
    it.each([
        ['orders', orders, '/account/bestellingen/'],
        ['edit-account', editAccount, '/account/bewerken/'],
        ['edit-address', editAddress, '/account/adres/'],
    ])('%s goes on in one step', (_, open, target) => {
        expect(stepOf(open())).toEqual(permanentStepTo(target));
    });

    it('keeps what stands behind a link for a password', () => {
        expect(
            stepOf(
                lostPassword(
                    ask('/account/lost-password/?key=invented&id=7&login=noor'),
                ),
            ),
        ).toEqual(
            permanentStepTo(
                '/account/wachtwoord-vergeten/?key=invented&id=7&login=noor',
            ),
        );
    });

    it.each([
        ['1042', '/account/bestelgegevens/1042/'],
        ['../../evil', '/account/bestellingen/'],
        ['', '/account/bestellingen/'],
    ])('of order "%s" goes to %s', async (number, target) => {
        const answer = await viewOrder(ask('/account/view-order/'), {
            params: Promise.resolve({ number }),
        });
        expect(stepOf(answer)).toEqual(permanentStepTo(target));
    });
});

describe('ordering again from an old mail', () => {
    const address = '/wp-admin/admin-post.php';

    it('goes to the new address with number and key', () => {
        const asked = ask(
            `${address}?action=mino_reorder&order_id=1042&key=wc_order_x&other=1`,
        );
        expect(stepOf(adminPost(asked))).toEqual(
            permanentStepTo('/account/opnieuw/?key=wc_order_x&order=1042'),
        );
    });

    it.each([
        '',
        '?action=logout',
        '?action=mino_reorder',
        '?action=mino_reorder&order_id=1042',
        '?action=mino_reorder&order_id=x&key=wc_order_x',
        '?action=other&order_id=1042&key=wc_order_x',
    ])('does not exist with "%s"', (question) => {
        const { status, to } = stepOf(adminPost(ask(address + question)));
        expect({ status, to }).toEqual({ status: 404, to: null });
    });
});
