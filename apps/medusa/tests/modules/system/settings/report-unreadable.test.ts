import { captureError } from '@minomarkt/observability/logger';
import { OutsideService } from '@minomarkt/shared/mode';
import { expect, it, vi } from 'vitest';

import { reportUnreadable } from '~/modules/system/settings/report-unreadable';

const { reportUnreadableKey } = vi.hoisted(() => ({
    reportUnreadableKey: vi.fn(),
}));

vi.mock('@medusajs/framework', () => ({
    container: { hasRegistration: () => true },
}));
vi.mock('@medusajs/framework/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/modules/system/index', () => ({ SYSTEM_MODULE: 'system' }));
vi.mock('~/workflows/settings/report-unreadable-key', () => ({
    reportUnreadableKey,
}));

it('reports an alert that was not queued, and tries again', async () => {
    const fault = new Error('no table');
    reportUnreadableKey.mockRejectedValueOnce(fault);
    await reportUnreadable(OutsideService.Mollie);
    expect(captureError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ cause: fault }),
        { tag: 'settings' },
    );
    await reportUnreadable(OutsideService.Mollie);
    await reportUnreadable(OutsideService.Mollie);
    expect(reportUnreadableKey).toHaveBeenCalledTimes(2);
    expect(captureError).toHaveBeenCalledOnce();
});
