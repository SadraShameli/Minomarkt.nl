import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLive } from '~/admin/lib/live';
import { LiveKind } from '~/lib/live-change';

class PretendSource extends EventTarget {
    static readonly CLOSED = 2;
    static opened: PretendSource[] = [];
    readyState = 1;
    readonly close = vi.fn();

    constructor(readonly address: string) {
        super();
        PretendSource.opened.push(this);
    }

    say(data: string): void {
        this.dispatchEvent(new MessageEvent('message', { data }));
    }
}

const client = new QueryClient();
const readAgain = vi.spyOn(client, 'invalidateQueries');

function Page({ kind }: { kind: LiveKind }) {
    const { isConnected } = useLive([kind], [['shop', kind]]);
    return <p>{isConnected ? 'connected' : 'alone'}</p>;
}

function show(...kinds: LiveKind[]) {
    return render(
        <QueryClientProvider client={client}>
            {kinds.map((kind) => (
                <Page key={kind} kind={kind} />
            ))}
        </QueryClientProvider>,
    );
}

function changeOf(kind: LiveKind): string {
    return JSON.stringify({ ids: ['invented_1'], kind });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('EventSource', PretendSource);
    PretendSource.opened = [];
    readAgain.mockReset().mockResolvedValue();
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('useLive', () => {
    it('shares one connection and reads only what changed', () => {
        const page = show(LiveKind.Order, LiveKind.Request);
        expect(PretendSource.opened).toHaveLength(1);
        const [source] = PretendSource.opened;
        expect(source?.address).toBe('/admin/shop/live');
        act(() => source?.say(changeOf(LiveKind.Order)));
        expect(readAgain).toHaveBeenCalledExactlyOnceWith({
            queryKey: ['shop', 'order'],
        });
        page.unmount();
        expect(source?.close).toHaveBeenCalledOnce();
    });

    it('asks by itself every 10 seconds, also without a connection', () => {
        const page = show(LiveKind.Order);
        act(() => {
            vi.advanceTimersByTime(30_000);
        });
        expect(readAgain).toHaveBeenCalledTimes(3);
        page.unmount();
        act(() => {
            vi.advanceTimersByTime(30_000);
        });
        expect(readAgain).toHaveBeenCalledTimes(3);
    });

    it('asks slower for a page that wants that', () => {
        const Calm = () => {
            useLive([LiveKind.Order], [['shop', 'calm']], 60_000);
            return null;
        };
        const page = render(
            <QueryClientProvider client={client}>
                <Calm />
            </QueryClientProvider>,
        );
        act(() => {
            vi.advanceTimersByTime(59_000);
        });
        expect(readAgain).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(readAgain).toHaveBeenCalledOnce();
        page.unmount();
    });

    it('says whether it is connected and connects again', () => {
        const page = show(LiveKind.Order);
        const [first] = PretendSource.opened;
        act(() => {
            first?.dispatchEvent(new Event('open'));
        });
        expect(screen.getByText('connected')).toBeTruthy();
        if (first) {
            first.readyState = PretendSource.CLOSED;
        }
        act(() => {
            first?.dispatchEvent(new Event('error'));
        });
        expect(screen.getByText('alone')).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(10_000);
        });
        expect(PretendSource.opened).toHaveLength(2);
        page.unmount();
    });

    it('is not disturbed by a text that it cannot read', () => {
        const page = show(LiveKind.Order);
        act(() => PretendSource.opened[0]?.say('no json'));
        expect(readAgain).not.toHaveBeenCalled();
        page.unmount();
    });
});
