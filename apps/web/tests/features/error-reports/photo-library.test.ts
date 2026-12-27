import { captureError } from '@minomarkt/observability/logger';
import { beforeEach, expect, it, vi } from 'vitest';

import { checkPhotoLibrary } from '~/features/error-reports/photo-library';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

beforeEach(() => {
    vi.resetModules();
    vi.mocked(captureError).mockClear();
});

it('stays silent when the library for photos loads', async () => {
    vi.doMock('sharp', () => ({ default: vi.fn() }));
    await checkPhotoLibrary();
    expect(captureError).not.toHaveBeenCalled();
});

it('reports a library for photos that does not load', async () => {
    vi.doMock('sharp', () => {
        throw new Error('ERR_DLOPEN_FAILED');
    });
    await checkPhotoLibrary();
    expect(captureError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
        tag: 'photos',
    });
});
