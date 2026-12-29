import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const recorder = {
    recordWhenAllowed: vi.fn(),
    stopBeforePrivatePage: vi.fn(),
};

const PRIVATE = '/account/link/';
const client = { addIntegration: vi.fn(), getOptions: vi.fn() };

const load = () => import('~/features/error-reports/start-recording');

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it('follows the choice of the visitor, then looks at the page', async () => {
    const { connectRecorder, startRecording } = await load();
    startRecording(client, '/menu/');
    connectRecorder(recorder);
    expect(recorder.recordWhenAllowed).toHaveBeenCalledExactlyOnceWith(client);
    expect(recorder.stopBeforePrivatePage).toHaveBeenCalledExactlyOnceWith(
        '/menu/',
    );
    expect(recorder.stopBeforePrivatePage).toHaveBeenCalledAfter(
        recorder.recordWhenAllowed,
    );
});

it('starts once when the reports are ready after the page', async () => {
    const { connectRecorder, startRecording } = await load();
    connectRecorder(recorder);
    expect(recorder.recordWhenAllowed).not.toHaveBeenCalled();
    startRecording(client, '/menu/');
    expect(recorder.recordWhenAllowed).toHaveBeenCalledExactlyOnceWith(client);
});

it('knows a private page that opens before the page works', async () => {
    const { connectRecorder, noteTransition, startRecording } = await load();
    startRecording(client, '/menu/');
    noteTransition(PRIVATE);
    connectRecorder(recorder);
    expect(recorder.stopBeforePrivatePage).toHaveBeenCalledExactlyOnceWith(
        PRIVATE,
    );
});

it('stops at once before a private page after that', async () => {
    const { connectRecorder, noteTransition, startRecording } = await load();
    connectRecorder(recorder);
    startRecording(client, '/menu/');
    noteTransition(PRIVATE);
    expect(recorder.stopBeforePrivatePage).toHaveBeenLastCalledWith(PRIVATE);
});

it('reports a recording that cannot start', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const fault = new Error('invented');
    recorder.recordWhenAllowed.mockImplementationOnce(() => {
        throw fault;
    });
    const { connectRecorder, startRecording } = await load();
    connectRecorder(recorder);
    startRecording(client, '/menu/');
    expect(report).toHaveBeenCalledExactlyOnceWith(fault);
});
