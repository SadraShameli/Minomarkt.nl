import { beforeEach, expect, it, vi } from 'vitest';

const recording = vi.hoisted(() => ({
    recordWhenAllowed: vi.fn(),
    stopBeforePrivatePage: vi.fn(),
}));

vi.mock('~/features/error-reports/recording', () => recording);

const PRIVATE = '/account/link/';
const client = { addIntegration: vi.fn(), getOptions: vi.fn() };

const load = () => import('~/features/error-reports/start-recording');

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
});

it('follows the choice of the visitor, then looks at the page', async () => {
    const { startRecording } = await load();
    startRecording(client, '/menu/');
    await vi.waitFor(() =>
        expect(recording.recordWhenAllowed).toHaveBeenCalledWith(client),
    );
    expect(recording.stopBeforePrivatePage).toHaveBeenCalledExactlyOnceWith(
        '/menu/',
    );
    expect(recording.stopBeforePrivatePage).toHaveBeenCalledAfter(
        recording.recordWhenAllowed,
    );
});

it('knows a private page that opens while the recording loads', async () => {
    const { noteTransition, startRecording } = await load();
    startRecording(client, '/menu/');
    noteTransition(PRIVATE);
    expect(recording.stopBeforePrivatePage).not.toHaveBeenCalled();
    await vi.waitFor(() =>
        expect(recording.stopBeforePrivatePage).toHaveBeenCalledExactlyOnceWith(
            PRIVATE,
        ),
    );
});

it('stops at once before a private page after that', async () => {
    const { noteTransition, startRecording } = await load();
    startRecording(client, '/menu/');
    await vi.waitFor(() =>
        expect(recording.recordWhenAllowed).toHaveBeenCalled(),
    );
    noteTransition(PRIVATE);
    expect(recording.stopBeforePrivatePage).toHaveBeenLastCalledWith(PRIVATE);
});

it('reports a part that cannot be loaded', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const fault = new Error('invented');
    recording.recordWhenAllowed.mockImplementationOnce(() => {
        throw fault;
    });
    const { startRecording } = await load();
    startRecording(client, '/menu/');
    await vi.waitFor(() =>
        expect(report).toHaveBeenCalledExactlyOnceWith(fault),
    );
    vi.unstubAllGlobals();
});
