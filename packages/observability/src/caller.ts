import { getIsolationScope, Scope, withIsolationScope } from '@sentry/core';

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

export function withoutCaller<Result>(work: () => Result): Result {
    return withIsolationScope(new Scope(), work);
}
