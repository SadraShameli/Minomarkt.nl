import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
        addEventListener: () => undefined,
        ready: Promise.resolve(),
        removeEventListener: () => undefined,
        status: 'loaded',
    },
});

afterEach(cleanup);
