import { type Mock, vi } from 'vitest';

export function pretendEventBus(emit: Mock) {
    return {
        clearGroupedEvents: vi.fn(),
        emit,
        releaseGroupedEvents: vi.fn(),
    };
}
