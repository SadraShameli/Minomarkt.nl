import { describe, expect, it } from 'vitest';

import { resolveAddress } from '~/features/addresses/resolve';
import {
    type AddressAnswer,
    AddressAnswerKind,
    type AddressBook,
} from '~/features/addresses/types';

const book: AddressBook = {
    live: new Set([
        '/',
        '/café/',
        '/contact/',
        '/kennisbank/',
        '/kennisbank/wat-is-lahmacun/',
        '/pakketten/',
        '/product-category/kapsalon/',
        '/product/pizza-test/',
        '/producten/',
    ]),
    oldNumbers: new Map([[12, '/contact/']]),
    redirects: new Map<string, string | null>([
        ['/about/', '/contact/'],
        ['/contact/', '/producten/'],
        ['/concept/', null],
        ['/eerste/', '/tweede/'],
        ['/tweede/', '/product/pizza-test/'],
        ['/kaart.pdf', '/producten/'],
        ['/met-vraag/', '/producten/?_product_category=kapsalon#lijst'],
        ['/rond/', '/om/'],
        ['/om/', '/rond/'],
        ['/elders/', 'https://other.example.test/pagina/'],
        ['/actie/', '/contact/'],
        ['/oude-actie/', '/actie/'],
        ['/vroeger/', '/weg/'],
    ]),
    removed: new Set(['/contact/', '/weg/']),
    temporary: new Set(['/actie/']),
    welcome: null,
};

const page: AddressAnswer = { kind: AddressAnswerKind.Page };
const gone: AddressAnswer = { kind: AddressAnswerKind.Gone };
const untouched: AddressAnswer = { kind: AddressAnswerKind.Untouched };

function moved(address: string, isTemporary = false): AddressAnswer {
    return { address, isTemporary, kind: AddressAnswerKind.Moved };
}

describe('resolveAddress', () => {
    it.each([
        '/',
        '/?s=pizza',
        '/producten/?_paged=2&utm_source=qr',
        '/product/pizza-test/?add-to-cart=12',
        '/caf%C3%A9/',
        '/caf%c3%a9/',
        '/contact/',
    ])('shows the page at %s', (address) => {
        expect(resolveAddress(address, book)).toEqual(page);
    });

    it.each([
        ['a redirect', '/about/', '/contact/'],
        ['a redirect without a slash', '/about', '/contact/'],
        ['a page without a slash', '/contact', '/contact/'],
        [
            'capitals and double slashes',
            '//Product//Pizza-Test',
            '/product/pizza-test/',
        ],
        ['two redirects in a row', '/eerste/', '/product/pizza-test/'],
        ['a file with a redirect', '/kaart.pdf', '/producten/'],
        [
            'what stands after the question mark',
            '/about?utm_source=mail&a=1',
            '/contact/?utm_source=mail&a=1',
        ],
        [
            'a target with its own question',
            '/met-vraag/?utm_source=x',
            '/producten/?_product_category=kapsalon&utm_source=x#lijst',
        ],
        ['another site', '/elders/', 'https://other.example.test/pagina/'],
        ['an own path in capitals', '/Account/', '/account/'],
    ])('makes one step for %s', (_name, address, target) => {
        expect(resolveAddress(address, book)).toEqual(moved(target));
    });

    it.each([
        ['/category/nieuws/', '/kennisbank/'],
        ['/tag/pizza/', '/kennisbank/'],
        ['/2025/', '/kennisbank/'],
        ['/2025/03/', '/kennisbank/'],
        ['/2025/03/08', '/kennisbank/'],
        ['/kennisbank-onderwerp/halal/', '/kennisbank/?_kb_category=halal'],
        [
            '/kennisbank-onderwerp/halal/page/2/',
            '/kennisbank/?_kb_category=halal',
        ],
        ['/product-category/eten/kapsalon/', '/product-category/kapsalon/'],
        ['/product-category/uncategorized/', '/producten/'],
        ['/producten/page/3/', '/producten/?_paged=3'],
        ['/producten/page/1/', '/producten/'],
        [
            '/product-category/eten/kapsalon/page/2/',
            '/product-category/kapsalon/?_paged=2',
        ],
        ['/contact/page/2/', '/contact/'],
        ['/comments/feed/', '/feed/'],
        ['/pakketten/feed/', '/feed/'],
        ['/product-category/kapsalon/feed/', '/feed/'],
        ['/kennisbank/wat-is-lahmacun/feed/', '/feed/'],
        ['/page-sitemap.xml', '/sitemap.xml'],
        ['/product-sitemap.xml', '/sitemap.xml'],
        ['/product_cat-sitemap.xml', '/sitemap.xml'],
        ['/product_tag-sitemap.xml', '/sitemap.xml'],
        ['/mino_bundle-sitemap.xml', '/sitemap.xml'],
        ['/mino_knowledge_base-sitemap.xml', '/sitemap.xml'],
        ['/?p=12', '/contact/'],
        ['/?page_id=12&utm_source=x', '/contact/?utm_source=x'],
        ['/?post_type=page&p=12', '/contact/'],
    ])('knows where %s of WordPress went', (address, target) => {
        expect(resolveAddress(address, book)).toEqual(moved(target));
    });

    it.each([
        ['an unknown address', '/bestaat-niet/'],
        ['a target that is not live', '/concept/'],
        ['a circle', '/rond/'],
        ['an unknown number', '/?p=99'],
        ['an unknown category', '/product-category/niets/'],
        ['the old admin', '/wp-admin/'],
        ['the old sign-in', '/wp-login.php'],
        ['an old program', '/xmlrpc.php'],
        ['another old address for programs', '/wp-json/wp/v2/posts'],
        ['an author', '/author/iemand/'],
    ])('gives nothing for %s', (_name, address) => {
        expect(resolveAddress(address, book)).toEqual(gone);
    });

    it.each([
        '/wp-json/mollie/v1/webhook',
        '/wp-json/mino/v1/print/connector/claim',
        '/wp-json/mino/v1/print/connector/heartbeat',
        '/wp-json/mino/v1/print/connector/begin',
        '/wp-json/mino/v1/print/connector/result',
        '/print/receipt-thermal.css',
        '/wp-json/mino/v1/telegram/webhook/example',
        '/wp-json/mino/v1/newsletter/brevo?token=example',
        '/api/mail-events',
        '/api/afmelden?key=example',
        '/admin/collections/pages',
        '/internal/addresses',
        '/account/orders/',
        '/account/view-order/12',
        '/afrekenen/order-received/12/?key=example',
        '/bestelling-ontvangen/12/',
        '/wp-admin/admin-post.php?action=mino_reorder',
        '/wp-content/uploads/2025/03/pizza.jpg',
        '/menu-bestanden/menu-classic-1.png',
        '/feed/',
        '/sitemap.xml',
        '/robots.txt',
        '/llms.txt',
        '/.well-known/change-password',
        '/?mino_auth=example',
        '/account/?mino_email_link=example',
        '/kapot%/',
    ])('leaves %s to others', (address) => {
        expect(resolveAddress(address, book)).toEqual(untouched);
    });

    it.each([
        ['itself', '/actie/?utm_source=x', '/contact/?utm_source=x'],
        ['a step on the way', '/oude-actie/', '/contact/'],
    ])('is temporary when %s is', (_name, address, target) => {
        expect(resolveAddress(address, book)).toEqual(moved(target, true));
    });

    it.each(['/weg/', '/weg', '/vroeger/'])(
        'says that %s is removed for good',
        (address) => {
            expect(resolveAddress(address, book)).toEqual({
                kind: AddressAnswerKind.Removed,
            });
        },
    );

    it('prefers a live page to a redirect', () => {
        expect(resolveAddress('/contact/', book)).toEqual(page);
    });
});
