import { render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    SpamCheck,
    type SpamCheckHandle,
} from '~/features/requests/spam-check';

vi.mock('altcha', () => ({}));
vi.mock('altcha/i18n/nl', () => ({}));

const ask = vi.fn<typeof fetch>();

function show(): SpamCheckHandle {
    const check = createRef<SpamCheckHandle>();
    render(<SpamCheck ref={check} />);
    if (check.current === null) {
        throw new Error('The check is not there');
    }
    return check.current;
}

function solve(): void {
    document
        .querySelector('altcha-widget')
        ?.dispatchEvent(
            new CustomEvent('verified', { detail: { payload: 'proof' } }),
        );
}

async function follow(proof: Promise<string | null>) {
    const taken = { at: null as number | null, proof: '' as string | null };
    void proof.then((value) => {
        taken.at = Date.now();
        taken.proof = value;
    });
    return taken;
}

beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async () => new Response('{"signature":"a"}'));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('the spam check', () => {
    it('waits until 3.6 seconds after the first focus', async () => {
        const check = show();
        check.start();
        await vi.advanceTimersByTimeAsync(1000);
        solve();
        const taken = await follow(check.takeProof());
        await vi.advanceTimersByTimeAsync(2500);
        expect(taken.at).toBeNull();
        await vi.advanceTimersByTimeAsync(200);
        expect(taken).toEqual({ at: 3600, proof: 'proof' });
    });

    it('goes on without a proof 5 seconds later', async () => {
        const check = show();
        check.start();
        const taken = await follow(check.takeProof());
        await vi.advanceTimersByTimeAsync(8700);
        expect(taken).toEqual({ at: 8600, proof: null });
    });

    it('asks a new challenge after a proof was taken', async () => {
        const check = show();
        ask.mockResolvedValue(new Response(null, { status: 503 }));
        const taken = await follow(check.takeProof());
        await vi.advanceTimersByTimeAsync(4000);
        expect(taken.proof).toBeNull();
        check.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(ask).toHaveBeenCalledTimes(2);
    });

    it('reports a challenge that never came, and goes on', async () => {
        const report = vi.fn();
        vi.stubGlobal('reportError', report);
        const fault = new TypeError('Failed to fetch');
        ask.mockRejectedValue(fault);
        const taken = await follow(show().takeProof());
        await vi.advanceTimersByTimeAsync(4000);
        expect(taken.proof).toBeNull();
        expect(report).toHaveBeenCalledExactlyOnceWith(fault);
    });
});
