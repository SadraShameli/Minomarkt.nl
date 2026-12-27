import { beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
    vi.resetModules();
});

it('hears the back button before the router of Next.js starts', async () => {
    const listen = vi.spyOn(window, 'addEventListener');
    await import('~/instrumentation-client');
    expect(listen).toHaveBeenCalledWith('popstate', expect.any(Function), {
        capture: true,
    });
    listen.mockClear();
    const { watchBack } = await import('~/lib/use-back-closes');
    watchBack();
    expect(listen).not.toHaveBeenCalled();
});
