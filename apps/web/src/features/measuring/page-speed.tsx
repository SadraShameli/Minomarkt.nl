'use client';

import {
    type DeviceType,
    NavigationType,
    type PageType,
    VitalRating,
    WebVital,
} from '@minomarkt/shared/values/measuring';
import { useReportWebVitals } from 'next/web-vitals';
import { useEffect } from 'react';
import * as z from 'zod/mini';

import { onConsentChange } from '~/features/consent/consent';

import { mayMeasureHere, measureWebVital } from './events';
import { currentDeviceType, currentPageType } from './page-types';

const DECIMALS = 4;

const Vital = z.object({
    id: z.string(),
    name: z.enum(WebVital),
    navigationType: z.enum(NavigationType),
    rating: z.enum(VitalRating),
    value: z.number(),
});
type Vital = z.infer<typeof Vital>;

type MeasuredPage = {
    readonly deviceType: DeviceType;
    readonly pageType: PageType;
};

const waiting = new Map<WebVital, Vital>();
const reported = new Map<string, number>();
let measuredPage: MeasuredPage | null = null;

function inDecimals(value: number): number {
    return Number(value.toFixed(DECIMALS));
}

function rememberPage(): void {
    measuredPage = {
        deviceType: currentDeviceType(),
        pageType: currentPageType(),
    };
}

function sendWaiting(): void {
    if (!measuredPage || !mayMeasureHere()) {
        return;
    }
    for (const vital of waiting.values()) {
        const { id, name, navigationType, rating, value } = vital;
        measureWebVital({
            ...measuredPage,
            metricDelta: inDecimals(value - (reported.get(id) ?? 0)),
            metricId: id,
            metricName: name,
            metricRating: rating,
            metricValue: inDecimals(value),
            navigationType,
        });
        reported.set(id, value);
    }
    waiting.clear();
}

function noteVital(measured: unknown): void {
    const vital = Vital.safeParse(measured);
    if (vital.success && reported.get(vital.data.id) !== vital.data.value) {
        waiting.set(vital.data.name, vital.data);
        sendWaiting();
    }
}

function startAgain({ persisted }: PageTransitionEvent): void {
    if (persisted) {
        waiting.clear();
        reported.clear();
        rememberPage();
    }
}

function sendAfterChange(): void {
    queueMicrotask(sendWaiting);
}

export function PageSpeed() {
    useEffect(() => {
        rememberPage();
        window.addEventListener('pageshow', startAgain, { capture: true });
        const stopFollowing = onConsentChange(sendAfterChange);
        return () => {
            window.removeEventListener('pageshow', startAgain, {
                capture: true,
            });
            stopFollowing();
        };
    }, []);
    useReportWebVitals(noteVital);

    return null;
}
