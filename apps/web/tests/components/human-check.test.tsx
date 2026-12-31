import { Locale } from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { act, render } from '@testing-library/react';
import { Activity, createRef, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    HumanCheck,
    type HumanCheckHandle,
} from '~/components/human-check/human-check';
import { HumanAction } from '~/lib/human-action';

let blocked = false;
function LoadedScript({
    onReady,
    onError,
}: {
    readonly onReady: () => void;
    readonly onError: () => void;
}) {
    useEffect(() => (blocked ? onError() : onReady()), [onReady, onError]);
    return null;
}

vi.mock('next/script', () => ({ default: LoadedScript }));

interface Settings {
    readonly 'expired-callback': () => void;
    readonly callback: (token: string) => void;
    readonly 'error-callback': () => void;
}

const shown: Settings[] = [];
const remove = vi.fn();
const reset = vi.fn();
const check = createRef<HumanCheckHandle>();

function view(mode: 'hidden' | 'visible') {
    return withMessages(
        Locale.Dutch,
        <Activity mode={mode}>
            <HumanCheck action={HumanAction.SignIn} ref={check} />
        </Activity>,
    );
}

async function show() {
    const screen = render(view('visible'));
    await act(async () => check.current?.start());
    return screen;
}

function take(): Promise<string | null> {
    return check.current?.takeToken() ?? Promise.reject(new Error('gone'));
}

beforeEach(() => {
    shown.length = 0;
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ siteKey: 'invented-key' })),
    );
    window.turnstile = {
        remove,
        render: (_place, settings) => {
            shown.push(settings as unknown as Settings);
            return `widget-${shown.length}`;
        },
        reset,
    };
});

afterEach(() => {
    delete window.turnstile;
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('HumanCheck', () => {
    it('gives the token and asks a new one after it', async () => {
        await show();
        act(() => shown[0]?.callback('first'));
        await expect(take()).resolves.toBe('first');
        expect(reset).toHaveBeenCalledExactlyOnceWith('widget-1');
        act(() => shown[0]?.callback('second'));
        await expect(take()).resolves.toBe('second');
    });

    it('loads again after a blocked script', async () => {
        blocked = true;
        await show();
        blocked = false;
        await act(async () => check.current?.start());
        act(() => shown[0]?.callback('recovered'));
        await expect(take()).resolves.toBe('recovered');
    });

    it('gives a fresh token to one caller only', async () => {
        await show();
        act(() => shown[0]?.callback('expired'));
        act(() => shown[0]?.['expired-callback']());
        const first = take();
        await expect(take()).resolves.toBeNull();
        act(() => shown[0]?.callback('fresh'));
        await expect(first).resolves.toBe('fresh');
    });

    it('takes a token that comes after a fault', async () => {
        await show();
        act(() => shown[0]?.['error-callback']());
        act(() => shown[0]?.callback('later'));
        await expect(take()).resolves.toBe('later');
    });

    it('shows its widget again on a page that was kept', async () => {
        const screen = await show();
        act(() => shown[0]?.callback('old'));
        screen.rerender(view('hidden'));
        expect(remove).toHaveBeenCalledWith('widget-1');
        screen.rerender(view('visible'));
        expect(shown).toHaveLength(2);
        act(() => shown[1]?.callback('new'));
        await expect(take()).resolves.toBe('new');
    });
});
