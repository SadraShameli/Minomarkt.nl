import { ProblemCode } from '@minomarkt/shared/problems';
import { ReportView } from '@minomarkt/shared/shapes/report';
import { useQuery } from '@tanstack/react-query';

import { LIVE_QUERY } from '~/admin/lib/fresh';

import { readFromShop, RefusedReading } from '../access/read-shop.ts';

export const REPORTS_KEY = ['shop', 'reports'] as const;

export type ReportAddress = `/admin/shop/${'figures' | 'tax'}${string}`;

export type ReportQuery = Readonly<Record<string, string>>;

export interface AskedPart {
    readonly address: ReportAddress;
    readonly everyMs?: number | null;
    readonly isEnabled?: boolean;
    readonly query: ReportQuery;
}

export const ReportFault = {
    NotAllowed: 'notAllowed',
    Failed: 'failed',
} as const;

export type ReportFault = (typeof ReportFault)[keyof typeof ReportFault];

export function addressOf(
    address: ReportAddress,
    query: ReportQuery,
): ReportAddress {
    const words = new URLSearchParams(
        Object.entries(query).filter(([, value]) => value !== ''),
    ).toString();
    return words === '' ? address : `${address}?${words}`;
}

export function useReport({
    address,
    everyMs = null,
    isEnabled = true,
    query,
}: AskedPart) {
    const asked = addressOf(address, query);
    return useQuery({
        enabled: isEnabled,
        queryFn: () => readFromShop(asked, ReportView),
        queryKey: [...REPORTS_KEY, asked],
        refetchInterval: everyMs ?? false,
        refetchIntervalInBackground: true,
        ...LIVE_QUERY,
    });
}

export function faultOf(error: Error): ReportFault {
    return error instanceof RefusedReading &&
        error.problem?.code === ProblemCode.NotAllowed
        ? ReportFault.NotAllowed
        : ReportFault.Failed;
}
