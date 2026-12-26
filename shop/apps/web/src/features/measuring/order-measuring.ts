import type { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';

import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';

import { isAllowed, readConsent, readCookie } from '~/features/consent/choice';

import { readAlgoliaClicks, readAlgoliaToken } from './algolia-insights';

const VISITOR_COOKIE = '_ga';
const VISIT_COOKIE_START = '_ga_';
const MEASUREMENT_ID_START = 'G-';
const VISITOR_NUMBER = /^GA\d+\.\d+\.(\d{1,20}\.\d{1,20})$/;
const VISIT_NUMBER = /^GS\d+\.\d+\.s?(\d{1,20})(?!\d)/;

function readNumber(
    cookies: string,
    name: string,
    pattern: RegExp,
): string | null {
    return pattern.exec(readCookie(cookies, name) ?? '')?.[1] ?? null;
}

export function readVisitorNumber(cookies: string): string | null {
    return readNumber(cookies, VISITOR_COOKIE, VISITOR_NUMBER);
}

function readVisitNumber(
    cookies: string,
    measurementId: string,
): string | null {
    return measurementId.startsWith(MEASUREMENT_ID_START)
        ? readNumber(
              cookies,
              VISIT_COOKIE_START +
                  measurementId.slice(MEASUREMENT_ID_START.length),
              VISIT_NUMBER,
          )
        : null;
}

export function readOrderMeasuring(
    cookies: string,
    measurementId: string,
): OrderMeasuring {
    const consent = readConsent(cookies);
    const { statistics } = consent;
    const marketing = isAllowed(ConsentKind.Marketing, consent);
    if (statistics === MeasuringChoice.Refused) {
        return { statistics, marketing };
    }
    const numbers = {
        clientId: readVisitorNumber(cookies),
        sessionId: readVisitNumber(cookies, measurementId),
    };
    return statistics === MeasuringChoice.Yes
        ? {
              statistics,
              marketing,
              ...numbers,
              algoliaToken: readAlgoliaToken(cookies),
              algoliaClicks: readAlgoliaClicks(cookies),
          }
        : { statistics, marketing, ...numbers };
}
