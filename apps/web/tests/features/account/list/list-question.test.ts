import { expect, it } from 'vitest';

import { askedQuestion } from '~/features/account/list/asked-question';
import { ownListQuestion } from '~/features/account/list/list-question';
import { ordersListAddress } from '~/features/account/orders/order-search';

it('gives the page and the browser one question for one address', () => {
    const address = '?pagina=2&utm_source=mail&zoek=wrap&soort=lopend';
    const parameters = new URLSearchParams(address);
    const question = ownListQuestion((name) => parameters.get(name));
    expect(question).toBe('?zoek=wrap&soort=lopend&pagina=2');
    expect(askedQuestion(Object.fromEntries(parameters))).toBe(question);
});

it('writes an address as the links of the list do', () => {
    const address = ordersListAddress({ page: 2, search: 'warme wrap' });
    const { search } = new URL(address, 'https://shop.example.test');
    const parameters = new URLSearchParams(search);
    expect(ownListQuestion((name) => parameters.get(name))).toBe(search);
});

it('is empty without a word, a kind and a page', () => {
    expect(ownListQuestion(() => null)).toBe('');
    expect(askedQuestion({ zoek: ['', 'x'] })).toBe('');
});
