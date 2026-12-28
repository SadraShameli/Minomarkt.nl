import { AsyncLocalStorage } from 'node:async_hooks';

const RUNNER_OF_SENTRY = Symbol.for('__SENTRY_SAFE_RANDOM_ID_WRAPPER__');
const PAGES_OF_NEXT = '@next/work-unit-async-storage@';

function outsidePages<Result>(work: () => Result): Result {
    const name = Object.getOwnPropertySymbols(globalThis).find((symbol) =>
        symbol.description?.startsWith(PAGES_OF_NEXT),
    );
    const pages: unknown = name && Reflect.get(globalThis, name);
    return pages instanceof AsyncLocalStorage ? pages.exit(work) : work();
}

Reflect.set(globalThis, RUNNER_OF_SENTRY, outsidePages);

export {
    captureException,
    getIsolationScope,
    Scope,
    startNewTrace,
    withIsolationScope,
} from '@sentry/core';
