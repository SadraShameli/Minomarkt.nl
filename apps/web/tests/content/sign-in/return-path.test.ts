import { expect, it } from 'vitest';

import {
    keepState,
    readReturnPath,
    readState,
} from '~/content/sign-in/return-path';

const STATE = 's'.repeat(43);

it.each([
    ['/menu-tv/?keuze=creme:grill', '/menu-tv/?keuze=creme:grill'],
    [null, '/'],
    ['https://evil.example.test/', '/'],
    ['//evil.example.test/', '/'],
    [String.raw`/\evil.example.test/`, '/'],
    ['/\t/evil.example.test/', '/'],
    ['/.//evil.example.test/', '/'],
    [`/?${'=,'.repeat(501)}`, '/'],
])('goes back from %j to %s', (asked, path) => {
    expect(readReturnPath(asked)).toBe(path);
});

it('keeps the state and the page together', () => {
    expect(readState(keepState(STATE, '/menu-tv/'))).toEqual({
        path: '/menu-tv/',
        state: STATE,
    });
    expect(readState(STATE)).toEqual({ path: '/', state: STATE });
    expect(readState(undefined).state).toBeUndefined();
});
