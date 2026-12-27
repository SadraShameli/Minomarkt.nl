import type { ReportView } from '@minomarkt/shared/shapes/report';
import {
    MessageKind,
    ReportKind,
} from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import type { ChatKind } from '../define.ts';
import type { Samples } from './index.ts';
import { alertSamples } from './shop.ts';

const line = {
    at: '2027-01-09T16:00:00.000Z',
    details: {},
    person: 'Sem Voorbeeld',
    subject: null,
    title: null,
};

const report: ReportView = {
    blocks: [
        {
            figures: [
                {
                    earlier: [
                        {
                            label: 'Vorige week',
                            value: { kind: 'count', value: 9 },
                        },
                    ],
                    label: 'Bestellingen',
                    value: { kind: 'count', value: 12 },
                },
                {
                    earlier: [],
                    label: 'Bestelwaarde',
                    value: { kind: 'cents', value: 18_250 },
                },
            ],
            kind: 'figures',
            title: 'Bestellingen',
        },
    ],
    contents: 'Zonder geannuleerde bestellingen.',
    dateName: 'Afhaaldag: 9 jan 2027',
    madeAt: '2027-01-09T16:00:00.000Z',
    title: 'Voorbeeldrapport',
};

const reportSamples = [{ name: 'Gewone dag', values: report }];

export const chatSamples: Samples<ChatKind> = {
    ...alertSamples,
    [ReportKind.Morning]: reportSamples,
    [ReportKind.Evening]: reportSamples,
    [ReportKind.GoogleDay]: reportSamples,
    [ReportKind.GoogleWeek]: reportSamples,
    [ReportKind.GoogleMonth]: reportSamples,
    [MessageKind.StaffLog]: [
        {
            name: 'Gerecht uit tot morgen',
            values: {
                ...line,
                action: StaffAction.AvailabilitySet,
                details: { on: false, untilTomorrow: true },
                subject: 'prod_pizza',
                title: 'Pizza Voorbeeld',
            },
        },
        {
            name: 'Kortingscode',
            values: {
                ...line,
                action: StaffAction.CouponMake,
                details: { code: 'VOORBEELD10', isNew: true },
            },
        },
        {
            name: 'Bestelling verzet',
            values: {
                ...line,
                action: StaffAction.OrderMove,
                details: {
                    newStart: '2027-01-10T17:00:00.000Z',
                    oldStart: '2027-01-09T16:30:00.000Z',
                },
                subject: 'order_1042',
                title: '#1042',
            },
        },
        {
            name: 'Dag gesloten',
            values: {
                ...line,
                action: StaffAction.PickupClose,
                details: { orders: 3 },
                subject: '2027-01-12',
            },
        },
        {
            name: 'Dag weer open',
            values: {
                ...line,
                action: StaffAction.PickupReopen,
                subject: '2027-01-12',
            },
        },
        {
            name: 'Punten',
            values: {
                ...line,
                action: StaffAction.PointsCorrect,
                details: { balance: 170, points: 50 },
                subject: 'cus_voorbeeld',
            },
        },
        {
            name: 'Cache',
            values: {
                ...line,
                action: StaffAction.SystemRefresh,
                details: { emptied: 12, unanswered: 0 },
            },
        },
    ],
};
