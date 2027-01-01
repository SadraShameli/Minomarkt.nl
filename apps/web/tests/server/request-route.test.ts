import { expect, it } from 'vitest';

import { requestRoute } from '~/server/request-route';

it.each([
    ['/', '/'],
    ['/en/', '/'],
    ['/ar/menu/?naam=verzonnen', '/menu/'],
    ['/uk/category/verzonnen/', '/categorie/*/'],
    ['/pakketten/verzonnen-pakket/', '/pakketten/*/'],
    ['/_next/static/chunks/verzonnen.js', '/_next/static'],
    ['/_next/image?url=verzonnen', '/_next/image'],
    ['/api/media/file/verzonnen.jpg', '/api/media/file/*'],
])('calls %s %s', (address, route) => {
    expect(requestRoute(address, 200)).toBe(route);
});

it('has one name for everything that is not there', () => {
    expect(requestRoute('/wp-login.php', 404)).toBe('~missing');
});
