import {
    getIsolationScope,
    Scope,
    startNewTrace,
    withIsolationScope,
} from './sentry-core.ts';

function isInRequest(): boolean {
    const { sdkProcessingMetadata } = getIsolationScope().getScopeData();
    return sdkProcessingMetadata.normalizedRequest !== undefined;
}

export function nameCaller(id: string): void {
    if (isInRequest()) {
        getIsolationScope().setUser({ id });
    }
}

export function forgetHeaders(): void {
    if (isInRequest()) {
        getIsolationScope().setSDKProcessingMetadata({
            normalizedRequest: { headers: {} },
        });
    }
}

export function forNobody<Result>(work: () => Result): Result {
    return withIsolationScope(new Scope(), () => startNewTrace(work));
}
