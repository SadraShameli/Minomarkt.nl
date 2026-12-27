import { expect, it } from 'vitest';

import {
    keepState,
    readReturnPath,
    readState,
} from '~/content/sign-in/return-path';

const STATE = 's'.repeat(43);

it.each([
    ['/menu-tv/?selection=creme:grill', '/menu-tv/?selection=creme:grill'],
    [null, '/admin'],
    ['https://evil.example.test/', '/admin'],
    ['//evil.example.test/', '/admin'],
    [String.raw`/\evil.example.test/`, '/admin'],
    ['/\t/evil.example.test/', '/admin'],
    ['/.//evil.example.test/', '/admin'],
    [`/?${'=,'.repeat(501)}`, '/admin'],
])('goes back from %j to %s', (asked, path) => {
    expect(readReturnPath(asked)).toBe(path);
});

it('keeps the state and the page together', () => {
    expect(readState(keepState(STATE, '/menu-tv/'))).toEqual({
        path: '/menu-tv/',
        state: STATE,
    });
    expect(readState(STATE)).toEqual({ path: '/admin', state: STATE });
    expect(readState(undefined).state).toBeUndefined();
});
