import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    openAddress,
    openOutside,
    replaceAddress,
} from '~/lib/i18n/open-address';

const assign = vi.fn();
const replace = vi.fn();
const { dataset } = document.documentElement;

beforeEach(() => {
    vi.stubGlobal('location', { assign, replace });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    delete dataset.pageLeaving;
});

it.each([
    ['another page', openAddress, assign, '/winkelmandje/'],
    ['another page without a step', replaceAddress, replace, '/winkelmandje/'],
    ['another site', openOutside, assign, 'https://google.example.test/'],
])('fades the page until %s is there', (_name, open, go, address) => {
    open(address);
    expect(go).toHaveBeenCalledExactlyOnceWith(address);
    expect(dataset.pageLeaving).toBe('');
});
