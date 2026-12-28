import type { BrowserEvent } from '@minomarkt/shared/shapes/measuring';
import { BrowserEventName } from '@minomarkt/shared/values/measuring';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const login: BrowserEvent = { name: BrowserEventName.Login };
const signUp: BrowserEvent = { name: BrowserEventName.SignUp };
const review: BrowserEvent = { name: BrowserEventName.ReviewSubmit };

function loadMeasure() {
    return import('~/lib/measure');
}

beforeEach(() => {
    vi.resetModules();
});

describe('measure', () => {
    it('keeps events until it is connected', async () => {
        const { connectMeasure, measure } = await loadMeasure();
        const sent: BrowserEvent[] = [];
        measure(login);
        measure(signUp);
        connectMeasure((event) => {
            sent.push(event);
        });
        expect(sent).toEqual([login, signUp]);
        measure(review);
        expect(sent).toEqual([login, signUp, review]);
    });

    it('sends no event twice when it is connected again', async () => {
        const { connectMeasure, measure } = await loadMeasure();
        const first = vi.fn();
        const second = vi.fn();
        measure(login);
        connectMeasure(first);
        connectMeasure(second);
        measure(signUp);
        expect(first.mock.calls).toEqual([[login]]);
        expect(second.mock.calls).toEqual([[signUp]]);
    });

    it('drops what was kept when the visitor refuses', async () => {
        const { connectMeasure, measure } = await loadMeasure();
        const send = vi.fn();
        measure(login);
        connectMeasure(null);
        measure(signUp);
        connectMeasure(send);
        expect(send).not.toHaveBeenCalled();
        measure(review);
        expect(send.mock.calls).toEqual([[review]]);
    });

    it('sends nothing after a refusal later on', async () => {
        const { connectMeasure, measure } = await loadMeasure();
        const send = vi.fn();
        connectMeasure(send);
        measure(login);
        connectMeasure(null);
        measure(signUp);
        expect(send.mock.calls).toEqual([[login]]);
    });

    it('keeps the order when sending causes another event', async () => {
        const { connectMeasure, measure } = await loadMeasure();
        const sent: BrowserEvent[] = [];
        measure(login);
        measure(signUp);
        connectMeasure((event) => {
            sent.push(event);
            if (event === login) {
                measure(review);
            }
        });
        expect(sent).toEqual([login, signUp, review]);
    });
});
