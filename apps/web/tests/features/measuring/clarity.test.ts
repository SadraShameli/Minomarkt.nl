import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function loadClarity() {
    return import('~/features/measuring/clarity');
}

beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('window', {});
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('Clarity', () => {
    it('is started by its event, once per load', async () => {
        const { startClarity } = await loadClarity();
        startClarity();
        startClarity();
        expect(window.dataLayer).toEqual([{ event: 'cmplz_event_statistics' }]);
    });

    it('hears a refusal and stops', async () => {
        const { stopClarity } = await loadClarity();
        const clarity = vi.fn();
        Object.assign(window, { clarity });
        stopClarity();
        expect(clarity.mock.calls).toEqual([
            [
                'consentv2',
                { ad_Storage: 'denied', analytics_Storage: 'denied' },
            ],
            ['stop'],
        ]);
    });

    it('needs no stop when it never started', async () => {
        const { stopClarity } = await loadClarity();
        expect(() => stopClarity()).not.toThrow();
    });
});
