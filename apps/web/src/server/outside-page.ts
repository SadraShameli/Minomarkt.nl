import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';

const RUNNER_OF_SENTRY = Symbol.for('__SENTRY_SAFE_RANDOM_ID_WRAPPER__');

export function outsidePage<Result>(work: () => Result): Result {
    return workUnitAsyncStorage.exit(work);
}

export function letSentryAskOutsidePages(): void {
    Reflect.set(globalThis, RUNNER_OF_SENTRY, outsidePage);
}
