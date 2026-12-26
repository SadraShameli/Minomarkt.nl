import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    reportErrors,
    tellMove,
} from '~/features/error-reports/early-errors';
import { REPORT_SETTINGS_MARK } from '~/features/error-reports/mark';

const { move, startInBrowser } = vi.hoisted(() => ({
    move: vi.fn(),
    startInBrowser: vi.fn(),
}));

vi.mock('~/features/error-reports/start-browser', () => ({ startInBrowser }));

beforeEach(() => {
    vi.clearAllMocks();
    startInBrowser.mockReturnValue(move);
});

afterEach(() => {
    document.head.replaceChildren();
});

it('loads nothing without settings on the page', async () => {
    await reportErrors();
    tellMove('/cart/', 'push');
    expect(startInBrowser).not.toHaveBeenCalled();
});

it('passes the settings on, and every move after that', async () => {
    const mark = document.createElement('meta');
    mark.name = REPORT_SETTINGS_MARK;
    mark.content = '{}';
    document.head.append(mark);
    await reportErrors();
    expect(startInBrowser).toHaveBeenCalledWith('{}', []);
    tellMove('/cart/', 'push');
    expect(move).toHaveBeenCalledWith('/cart/', 'push');
});

it('breaks nothing when the settings are wrong', async () => {
    const mark = document.createElement('meta');
    mark.name = REPORT_SETTINGS_MARK;
    document.head.append(mark);
    startInBrowser.mockImplementation(() => {
        throw new Error('invented');
    });
    await expect(reportErrors()).resolves.toBeUndefined();
});
