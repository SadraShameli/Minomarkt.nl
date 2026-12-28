import { type Mock, vi } from 'vitest';

export function pretendEventBus(emit: Mock) {
    return {
        clearGroupedEvents: vi.fn(() => Promise.resolve()),
        emit,
        releaseGroupedEvents: vi.fn(() => Promise.resolve()),
    };
}
