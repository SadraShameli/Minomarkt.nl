import { AsyncLocalStorage } from 'node:async_hooks';

const RUNNER_OF_SENTRY = Symbol.for('__SENTRY_SAFE_RANDOM_ID_WRAPPER__');

export function takeRandomOutsidePages(): void {
    Reflect.set(globalThis, RUNNER_OF_SENTRY, AsyncLocalStorage.snapshot());
}
