import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, Text, toast } from '@medusajs/ui';
import { dateText } from '@minomarkt/shared/format';
import type { PersonForStaff } from '@minomarkt/shared/shapes/people';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { Line, PersonBlock, Row } from '~/admin/components/customers/block';
import {
    CUSTOMER_ADDRESSES,
    CUSTOMERS_KEY,
    type MessageChoice,
} from '~/admin/lib/customers/api';
import { CorrectionWork } from '~/workflows/customers/correction-input';

const KINDS = ['newsletter', 'reviewRequest', 'reminder'] as const;

const Released = z.object({
    released: z.enum(['held_back', 'in_review', 'released']),
});

function useChoiceText() {
    const { t } = useTranslation('customers');
    return ({ isOn, refusedAt, since }: MessageChoice): string => {
        if (isOn) {
            return since === null
                ? t('messages.on')
                : t('messages.onSince', { day: dateText(since) });
        }
        return refusedAt === null
            ? t('messages.off')
            : t('messages.refused', { day: dateText(refusedAt) });
    };
}

function BlockedAddress({
    block,
    customerId,
}: {
    readonly block: NonNullable<PersonForStaff['blockedAddress']>;
    readonly customerId: string;
}) {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const { isRunning, run } = useConfirmedAction();

    async function release(): Promise<void> {
        const outcome = await run({
            address: CUSTOMER_ADDRESSES.customer(customerId),
            body: { work: CorrectionWork.ReleaseAddress },
            confirmText: t('blocked.release'),
            title: t('blocked.question'),
        });
        if (!outcome.isDone) {
            return;
        }
        const { released } = Released.parse(outcome.answer);
        if (released === 'released') {
            toast.success(t('blocked.results.released'));
        } else {
            toast.info(t(`blocked.results.${released}`));
        }
        await client.invalidateQueries({ queryKey: CUSTOMERS_KEY });
    }

    return (
        <div className="flex flex-col items-start gap-y-4 px-6 py-4">
            <Text size="small" weight="plus">
                {t('blocked.title')}
            </Text>
            <Text size="small">
                {t(`blocked.reasons.${block.reason}`, {
                    day: dateText(block.at),
                })}
            </Text>
            <OwnerOnly>
                <Button
                    isLoading={isRunning}
                    onClick={() => void release()}
                    size="small"
                    variant="secondary"
                >
                    {t('blocked.release')}
                </Button>
            </OwnerOnly>
        </div>
    );
}

export default function CustomerMessages({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    const { t } = useTranslation('customers');
    const choiceText = useChoiceText();
    return (
        <PersonBlock person={id} title={t('messages.title')}>
            {({ account, person }) => (
                <>
                    {account === null ? (
                        <Line>{t('messages.guest')}</Line>
                    ) : (
                        <dl className="divide-y">
                            {KINDS.map((kind) => (
                                <Row
                                    key={kind}
                                    label={t(`messages.kinds.${kind}`)}
                                >
                                    {choiceText(account.messages[kind])}
                                </Row>
                            ))}
                            <Row label={t('messages.measuring')}>
                                {t(
                                    account.refusedMeasuring
                                        ? 'messages.measuringRefused'
                                        : 'messages.measuringNotRefused',
                                )}
                            </Row>
                        </dl>
                    )}
                    {person.blockedAddress && (
                        <BlockedAddress
                            block={person.blockedAddress}
                            customerId={id}
                        />
                    )}
                </>
            )}
        </PersonBlock>
    );
}

export const config = defineWidgetConfig({
    id: 'customer-messages',
    zone: 'customer.details.side',
});
