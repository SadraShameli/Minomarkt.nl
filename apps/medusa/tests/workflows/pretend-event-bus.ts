import { type Mock, vi } from 'vitest';

export function pretendEventBus(emit: Mock) {
    return {
        clearGroupedEvents: vi.fn(async () => null),
        emit,
        releaseGroupedEvents: vi.fn(async () => null),
    };
}
