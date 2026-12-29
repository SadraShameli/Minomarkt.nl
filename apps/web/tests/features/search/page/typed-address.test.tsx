import { expect, it } from 'vitest';

import { typedAddress } from '~/features/search/page/typed-address';

it.each([
    ['  kip   pizza ', '/zoeken/?zoek=kip+pizza'],
    ['', '/zoeken/'],
])('leads "%s" to %s', (word, address) => {
    const form = document.createElement('form');
    const field = document.createElement('input');
    field.name = 'zoek';
    field.value = word;
    form.append(field);
    expect(typedAddress(form)).toBe(address);
});
