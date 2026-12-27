import { vi } from 'vitest';

export function pretendResizeObserver(): void {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            readonly disconnect = vi.fn();
            readonly observe = vi.fn();
            readonly unobserve = vi.fn();
        },
    );
}
