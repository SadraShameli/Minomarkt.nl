import { act } from '@testing-library/react';
import { vi } from 'vitest';

export async function answered(): Promise<void> {
    await act(async () => {
        await vi.dynamicImportSettled();
        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
    });
}
