import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    openAddress,
    openOutside,
    replaceAddress,
} from '~/lib/i18n/open-address';
import { isPageLeaving } from '~/lib/page-leaving';

const assign = vi.fn();
const replace = vi.fn();

beforeEach(() => {
    vi.stubGlobal('location', { assign, replace });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it.each([
    ['another page', openAddress, assign, '/winkelmandje/'],
    ['another page without a step', replaceAddress, replace, '/winkelmandje/'],
    ['another site', openOutside, assign, 'https://google.example.test/'],
])('knows that the page is left for %s', (_name, open, go, address) => {
    open(address);
    expect(go).toHaveBeenCalledExactlyOnceWith(address);
    expect(isPageLeaving()).toBe(true);
});
