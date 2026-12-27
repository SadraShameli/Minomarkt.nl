import { DeviceType, PageType } from '@minomarkt/shared/shapes/measuring';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Events from '~/features/measuring/events';
import { PageSpeed } from '~/features/measuring/page-speed';

const { consentListeners, measureWebVital, page, reporters } = vi.hoisted(
    () => ({
        consentListeners: new Set<() => void>(),
        measureWebVital: vi.fn<typeof Events.measureWebVital>(),
        page: { deviceType: '', isOpen: true, pageType: '' },
        reporters: new Set<(vital: unknown) => void>(),
    }),
);

vi.mock('next/web-vitals', () => ({
    useReportWebVitals: (report: (vital: unknown) => void) => {
        reporters.add(report);
    },
}));
vi.mock('~/features/consent/consent', () => ({
    onConsentChange: (listener: () => void) => {
        consentListeners.add(listener);
        return () => consentListeners.delete(listener);
    },
}));
vi.mock('~/features/measuring/events', () => ({
    mayMeasureHere: () => page.isOpen,
    measureWebVital,
}));
vi.mock('~/features/measuring/page-types', () => ({
    currentDeviceType: () => page.deviceType,
    currentPageType: () => page.pageType,
}));

const shift = {
    delta: 0,
    entries: [],
    id: 'v6-1',
    name: 'CLS',
    navigationType: 'navigate',
    rating: 'good',
    value: 0.012345,
};

function report(vital: object): void {
    for (const tell of reporters) {
        tell({ ...shift, ...vital });
    }
}

function returnFromMemory(): void {
    window.dispatchEvent(
        Object.assign(new Event('pageshow'), { persisted: true }),
    );
}

beforeEach(() => {
    returnFromMemory();
    page.deviceType = DeviceType.Mobile;
    page.isOpen = true;
    page.pageType = PageType.Menu;
    render(<PageSpeed />);
});

afterEach(() => {
    returnFromMemory();
    measureWebVital.mockClear();
});

describe('page speed', () => {
    it('sends a measure in four decimals', () => {
        report({});
        expect(measureWebVital.mock.calls).toEqual([
            [
                {
                    deviceType: DeviceType.Mobile,
                    metricDelta: 0.0123,
                    metricId: 'v6-1',
                    metricName: 'CLS',
                    metricRating: 'good',
                    metricValue: 0.0123,
                    navigationType: 'navigate',
                    pageType: PageType.Menu,
                },
            ],
        ]);
    });

    it('sends the difference since the last report', () => {
        report({ value: 0.01 });
        report({ value: 0.01 });
        report({ value: 0.04 });
        expect(
            measureWebVital.mock.calls.map(([vital]) => vital.metricDelta),
        ).toEqual([0.01, 0.03]);
    });

    it.each([
        ['FCP', { name: 'FCP' }],
        ['a page without a load', { navigationType: 'soft-navigation' }],
    ])('does not send %s', (_, vital) => {
        report(vital);
        expect(measureWebVital).not.toHaveBeenCalled();
    });

    it('names the page that was measured, not the one after it', () => {
        page.pageType = PageType.Cart;
        page.deviceType = DeviceType.Desktop;
        report({});
        expect(measureWebVital).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                deviceType: DeviceType.Mobile,
                pageType: PageType.Menu,
            }),
        );
    });

    it('waits while refused, and sends the last value after a yes', async () => {
        page.isOpen = false;
        report({ value: 0.01 });
        report({ value: 0.02 });
        expect(measureWebVital).not.toHaveBeenCalled();
        page.isOpen = true;
        for (const tell of consentListeners) {
            tell();
        }
        await Promise.resolve();
        expect(measureWebVital).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ metricDelta: 0.02, metricValue: 0.02 }),
        );
    });

    it('starts from zero on a page from the memory', () => {
        report({ value: 0.05 });
        page.pageType = PageType.Home;
        returnFromMemory();
        report({ navigationType: 'back-forward-cache', value: 0.05 });
        expect(measureWebVital).toHaveBeenLastCalledWith(
            expect.objectContaining({
                metricDelta: 0.05,
                pageType: PageType.Home,
            }),
        );
    });
});
