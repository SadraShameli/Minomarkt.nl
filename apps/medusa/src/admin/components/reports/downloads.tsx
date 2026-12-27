import { Button, Text, toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    ReportFileState,
    ReportFileType,
} from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { pagePerson } from '~/admin/components/access/page-person';
import { findInShop } from '~/admin/components/access/read-shop';
import { LIVE_QUERY } from '~/admin/lib/fresh';
import { saveFile } from '~/admin/lib/save-file';

import {
    addressOf,
    type ReportAddress,
    type ReportQuery,
    REPORTS_KEY,
} from './read-report';
import { FILE } from './use-question';

const STORED_FILE = '/admin/shop/figures/file';
const ASK_EVERY_MS = 3000;
const IN_BACKGROUND = 202;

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

export function useFile() {
    const { t } = useTranslation('reports');
    const [parameters, setParameters] = useSearchParams();
    const [isBusy, setIsBusy] = useState(false);

    async function ask(address: ReportAddress): Promise<void> {
        const response = await pagePerson.ask(address);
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
        await saveFile(response, 'cijfers');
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
    const { isBusy, make } = useFile();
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
                <Button
                    isLoading={isBusy}
                    onClick={() =>
                        void make(STORED_FILE, { download: '1', id })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('files.download')}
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
