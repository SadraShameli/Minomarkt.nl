import { Button, Text, toast } from '@medusajs/ui';
import { ProblemCode, ShopProblem } from '@minomarkt/shared/problems';
import {
    ReportFileState,
    ReportFileType,
} from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { LIVE_QUERY } from '~/admin/lib/fresh';

import { findInShop } from '../access/read-shop.ts';
import {
    addressOf,
    type ReportAddress,
    type ReportQuery,
    REPORTS_KEY,
} from './read-report.ts';
import { FILE } from './use-question.ts';

const STORED_FILE = '/admin/shop/figures/file';
const ASK_EVERY_MS = 3000;
const IN_BACKGROUND = 202;
const FILE_NAME = /filename="([^"]+)"/;

const Started = z.object({ id: z.string() });
const Stored = z.object({ state: z.enum(ReportFileState) });

const FILE_FAULTS: ReadonlySet<string> = new Set([
    'choose_pdf',
    'render_failed',
]);

function faultOf(answer: unknown): string {
    const problem = ShopProblem.safeParse(answer).data;
    if (problem?.code === ProblemCode.NotAllowed) {
        return 'files.notAllowed';
    }
    return problem?.code === ProblemCode.NotPossibleNow &&
        problem.values.state !== null &&
        FILE_FAULTS.has(problem.values.state)
        ? `files.${problem.values.state}`
        : 'files.failed';
}

function saveFile(name: string, content: Blob): void {
    const address = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.download = name;
    link.href = address;
    link.click();
    URL.revokeObjectURL(address);
}

export function useFile() {
    const { t } = useTranslation('reports');
    const [parameters, setParameters] = useSearchParams();
    const [isBusy, setIsBusy] = useState(false);

    async function ask(address: ReportAddress): Promise<void> {
        const response = await fetch(address, { credentials: 'include' });
        if (response.status === IN_BACKGROUND) {
            const { id } = Started.parse(await response.json());
            const next = new URLSearchParams(parameters);
            next.set(FILE, id);
            setParameters(next, { replace: true });
            return;
        }
        if (!response.ok) {
            const answer: unknown = await response.json().catch(() => null);
            toast.warning(t(faultOf(answer)));
            return;
        }
        const [, name = 'cijfers'] =
            FILE_NAME.exec(response.headers.get('content-disposition') ?? '') ??
            [];
        saveFile(name, await response.blob());
    }

    async function make(
        address: ReportAddress,
        query: ReportQuery,
    ): Promise<void> {
        setIsBusy(true);
        try {
            await ask(addressOf(address, query));
        } catch {
            toast.warning(t('files.failed'));
        } finally {
            setIsBusy(false);
        }
    }

    return { isBusy, make };
}

export function StoredFile() {
    const { t } = useTranslation('reports');
    const [parameters] = useSearchParams();
    const id = parameters.get(FILE) ?? '';
    const { data } = useQuery({
        enabled: id !== '',
        queryFn: () =>
            findInShop(`${STORED_FILE}?id=${encodeURIComponent(id)}`, Stored, {
                isOwnRefresh: true,
            }),
        queryKey: [...REPORTS_KEY, 'file', id],
        refetchInterval: ({ state }) =>
            state.data === undefined ||
            state.data?.state === ReportFileState.Working
                ? ASK_EVERY_MS
                : false,
        ...LIVE_QUERY,
    });
    if (id === '') {
        return null;
    }
    const state =
        data === null ? 'gone' : (data?.state ?? ReportFileState.Working);
    return (
        <div className="flex items-center gap-x-4" role="status">
            <Text size="small">{t(`files.states.${state}`)}</Text>
            {state === ReportFileState.Ready && (
                <Button asChild size="small" variant="secondary">
                    <a
                        download
                        href={`${STORED_FILE}?id=${encodeURIComponent(id)}&download=1`}
                    >
                        {t('files.download')}
                    </a>
                </Button>
            )}
        </div>
    );
}

interface DownloadsProps {
    readonly address?: ReportAddress;
    readonly isDisabled?: boolean;
    readonly query: ReportQuery;
}

export function Downloads({
    address = STORED_FILE,
    isDisabled = false,
    query,
}: DownloadsProps) {
    const { t } = useTranslation('reports');
    const { isBusy, make } = useFile();
    return (
        <div className="flex flex-wrap items-center gap-2">
            {Object.values(ReportFileType).map((type) => (
                <Button
                    disabled={isDisabled}
                    isLoading={isBusy}
                    key={type}
                    onClick={() => void make(address, { ...query, type })}
                    size="small"
                    variant="secondary"
                >
                    {t(`files.types.${type}`)}
                </Button>
            ))}
        </div>
    );
}
