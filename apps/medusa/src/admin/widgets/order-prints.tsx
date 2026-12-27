import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import {
    Alert,
    Button,
    Container,
    Heading,
    Label,
    Text,
    toast,
} from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import type {
    OrderForStaff,
    OrderReceipt,
} from '@minomarkt/shared/shapes/order';
import { DocumentKind, PaperLayout } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { NotRead } from '~/admin/components/not-read';
import { OldContent } from '~/admin/components/old-content';
import { JobBadge } from '~/admin/components/printing/job-badge';
import {
    JobButtons,
    usePrintWork,
} from '~/admin/components/printing/job-buttons';
import { LIVE_QUERY } from '~/admin/lib/fresh';
import { useOrder } from '~/admin/lib/orders/use-order';
import {
    downloadFile,
    FileKind,
    forgetShownRequests,
    PRINT_ADDRESSES,
    PRINT_KEYS,
    readPrintBoard,
} from '~/admin/lib/printing/api';
import { InvoiceDrawer } from '~/admin/lib/printing/invoice-drawer';
import { WhyNot } from '~/admin/lib/printing/job-actions';
import { PaperSelect } from '~/admin/routes/bonnen/receipt-preview';
import { mayPrint } from '~/modules/printing/job-machine';
import type { PrintBoard } from '~/workflows/printing/read/board-shape';

const ASK_EVERY_MS = 10_000;

type ShownReceipt = Pick<OrderReceipt, 'kind'> & Partial<OrderReceipt>;

function Receipts({
    orderId,
    receipts,
}: {
    readonly orderId: string;
    readonly receipts: readonly OrderReceipt[];
}) {
    const { t } = useTranslation('printing');
    const paperId = useId();
    const [isBusy, setIsBusy] = useState(false);
    const [paper, setPaper] = useState<PaperLayout>(PaperLayout.A4);
    const shown: readonly ShownReceipt[] = receipts.some(
        ({ kind }) => kind === DocumentKind.Receipt,
    )
        ? receipts
        : [{ kind: DocumentKind.Receipt }, ...receipts];

    async function download(
        kind: FileKind,
        documentId: string | undefined,
    ): Promise<void> {
        setIsBusy(true);
        try {
            const problem = await downloadFile(
                PRINT_ADDRESSES.receipt(orderId, { documentId, kind, paper }),
            );
            if (problem !== null) {
                toast.warning(t(problem.key, problem.values));
            }
        } catch {
            toast.warning(t('problems.general'));
        } finally {
            setIsBusy(false);
        }
    }

    return (
        <div className="flex flex-col gap-y-4 px-6 py-4">
            <Heading level="h3">{t('order.download')}</Heading>
            <div className="flex items-center gap-x-3">
                <Label htmlFor={paperId}>{t('pair.paper')}</Label>
                <PaperSelect id={paperId} onChoose={setPaper} value={paper} />
            </div>
            <ul className="flex flex-col gap-y-3">
                {shown.map(({ id, kind, madeOn, number }) => (
                    <li
                        className="flex flex-wrap items-center justify-between gap-2"
                        key={id ?? kind}
                    >
                        <Text size="small">
                            {t(`kinds.${kind}`)} {number}
                            {madeOn &&
                                ` · ${t('order.madeOn')} ${momentText(madeOn)}`}
                        </Text>
                        <div className="flex gap-2">
                            {([FileKind.Pdf, FileKind.Png] as const).map(
                                (file) => {
                                    const text = t(
                                        file === FileKind.Pdf
                                            ? 'order.pdf'
                                            : 'order.image',
                                    );
                                    return (
                                        <Button
                                            aria-label={`${text}: ${t(`kinds.${kind}`)} ${number ?? ''}`.trim()}
                                            disabled={isBusy}
                                            key={file}
                                            onClick={() =>
                                                void download(file, id)
                                            }
                                            size="small"
                                            variant="secondary"
                                        >
                                            {text}
                                        </Button>
                                    );
                                },
                            )}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function Prints({
    board,
    order,
}: {
    readonly board: PrintBoard;
    readonly order: OrderForStaff;
}) {
    const { t } = useTranslation('printing');
    const reasonId = useId();
    const { isRunning, printAgain } = usePrintWork();
    const whyNot = mayPrint(order.state)
        ? board.settings.stationId === null
            ? WhyNot.NoStation
            : null
        : WhyNot.OrderNotPrintable;
    return (
        <div className="flex flex-col gap-y-4 px-6 py-4">
            {board.jobs.length === 0 && (
                <Text size="small">{t('order.empty')}</Text>
            )}
            <ul className="flex flex-col gap-y-4">
                {board.jobs.map((job) => (
                    <li
                        className="flex flex-wrap items-start justify-between gap-3"
                        key={job.id}
                    >
                        <div className="flex flex-col items-start gap-y-1">
                            <JobBadge state={job.state} />
                            <Text size="xsmall">
                                {momentText(job.changedAt)}
                                {job.attempt > 0 &&
                                    ` · ${t('board.attempt')} ${job.attempt}`}
                            </Text>
                            <Text size="small">{job.message}</Text>
                        </div>
                        <JobButtons job={job} settings={board.settings} />
                    </li>
                ))}
            </ul>
            <div className="flex flex-col items-start gap-y-1">
                <Button
                    aria-describedby={whyNot ? reasonId : undefined}
                    disabled={isRunning || whyNot !== null}
                    onClick={() => void printAgain(order.id)}
                    size="small"
                    variant="secondary"
                >
                    {t('order.printAgain')}
                </Button>
                {whyNot && (
                    <Text id={reasonId} size="xsmall">
                        {t(`reasons.${whyNot}`)}
                    </Text>
                )}
            </div>
        </div>
    );
}

export default function OrderPrints({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    const { t } = useTranslation('printing');
    const order = useOrder(id);
    const board = useQuery({
        queryFn: () => readPrintBoard(true, id),
        queryKey: PRINT_KEYS.order(id),
        refetchInterval: ASK_EVERY_MS,
        ...LIVE_QUERY,
    });
    const prints = board.data;

    useEffect(() => {
        if (prints) {
            forgetShownRequests(prints);
        }
    }, [prints]);

    async function readAgain(): Promise<void> {
        await Promise.all([order.refetch(), board.refetch()]);
    }

    const isReady = order.data !== undefined && prints !== undefined;
    return (
        <Container className="divide-y p-0">
            <div className="flex items-center justify-between gap-4 px-6 py-4">
                <Heading level="h2">{t('order.title')}</Heading>
                {isReady && order.data.receivedAt !== null && (
                    <InvoiceDrawer onMade={readAgain} orderId={order.data.id} />
                )}
            </div>
            <OldContent className="mx-6 my-4" query={board} />
            {!isReady && (
                <NotRead
                    className="px-6 py-4"
                    query={{
                        isError: order.isError || board.isError,
                        refetch: readAgain,
                    }}
                />
            )}
            {isReady && (
                <>
                    <Prints board={prints} order={order.data} />
                    {order.data.receivedAt !== null && (
                        <Receipts
                            orderId={order.data.id}
                            receipts={order.data.receipts}
                        />
                    )}
                    {!prints.hasVatNumber && (
                        <div className="px-6 py-4">
                            <Alert variant="warning">
                                {t('settings.noVatNumber')}
                            </Alert>
                        </div>
                    )}
                </>
            )}
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'order-prints',
    zone: 'order.details',
});
