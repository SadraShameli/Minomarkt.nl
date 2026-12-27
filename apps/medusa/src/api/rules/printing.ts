import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method, ProofPlace } from './types.ts';
import type { MachineRule, PartRules } from './types.ts';

export const STATION_HEADER = 'x-mino-print-station';
export const STATION_KEY_HEADER = 'x-mino-print-key';

const CONNECTOR_BODY = '16kb';

const CONNECTOR_RULE: Omit<MachineRule, 'address'> = {
    body: { sizeLimit: CONNECTOR_BODY },
    method: Method.Post,
    proof: { name: STATION_KEY_HEADER, place: ProofPlace.Header },
    role: Access.Machine,
};

export const printing: PartRules = {
    rules: [
        {
            ...CONNECTOR_RULE,
            address: '/wp-json/mino/v1/print/connector/:action',
        },
        {
            address: '/print/:file',
            method: Method.Get,
            role: Access.Open,
        },
        {
            address: '/store/shop/orders/:id/receipt',
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/admin/shop/printing/board',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/shop/printing/test',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            action: StaffAction.PrintAgain,
            address: '/admin/shop/printing/jobs',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.PrintJob,
            address: '/admin/shop/printing/jobs/:id/release',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.PrintJob,
            address: '/admin/shop/printing/jobs/:id/retry',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.PrintJob,
            address: '/admin/shop/printing/jobs/:id/cancel',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.PrintStation,
            address: '/admin/shop/printing/stations',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.PrintStation,
            address: '/admin/shop/printing/stations/:id/revoke',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.ReceiptDownload,
            address: '/admin/shop/orders/:id/receipt',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            action: StaffAction.ReceiptDownload,
            address: '/admin/shop/orders/:id/invoice',
            method: Method.Post,
            role: Access.Staff,
        },
    ],
};
