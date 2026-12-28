import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { dateText } from '@minomarkt/shared/format';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Line, PersonBlock, Row } from '~/admin/components/customers/block';
import { PointsTable } from '~/admin/components/customers/points-table';
import { signedPoints } from '~/admin/components/customers/texts';
import { Pages } from '~/admin/components/pages';
import type { PersonPage } from '~/admin/lib/customers/api';
import { CorrectPoints } from '~/admin/routes/punten/parts/correct';

const PER_PAGE = 20;

function Balance({ person, points }: PersonPage) {
    const { t } = useTranslation('customers');
    const { balance, held, nextExpiry } = person.points;
    return (
        <dl className="divide-y">
            <Row label={t('points.balance')}>
                {t('points.count', { count: balance })}
                {balance < 0 && ` (${t('points.negative')})`}
            </Row>
            {points?.waiting
                .filter(({ state }) => state === 'pending')
                .map(({ id, order, points: amount }) => (
                    <Row key={id} label={t('points.pending')}>
                        {signedPoints(amount)}
                        {order && ` · #${order.number}`}
                    </Row>
                ))}
            {held > 0 && (
                <Row label={t('points.held')}>
                    {t('points.count', { count: held })}
                </Row>
            )}
            <Row label={t('points.nextExpiry')}>
                {person.expiryIsUnknown
                    ? t('points.expiryUnknown')
                    : nextExpiry === null
                      ? t('points.noExpiry')
                      : t('points.expiry', {
                            count: nextExpiry.points,
                            day: dateText(nextExpiry.day),
                        })}
            </Row>
        </dl>
    );
}

export default function CustomerPoints({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    const { t } = useTranslation('customers');
    const [pointsPage, setPointsPage] = useState(1);
    return (
        <PersonBlock
            extra={({ person: { contact }, points }) =>
                points && (
                    <CorrectPoints
                        customerId={id}
                        name={
                            [contact.firstName, contact.lastName]
                                .filter(Boolean)
                                .join(' ') ||
                            (contact.email ?? '')
                        }
                    />
                )
            }
            pages={{ ordersPage: 1, pointsPage }}
            person={id}
            title={t('points.title')}
        >
            {(page) =>
                page.points === null ? (
                    <Line>{t('points.guest')}</Line>
                ) : (
                    <>
                        <Balance {...page} />
                        {page.points.total === 0 ? (
                            <Line>{t('points.empty')}</Line>
                        ) : (
                            <PointsTable entries={page.points.entries} />
                        )}
                        <Pages
                            onPage={setPointsPage}
                            page={pointsPage}
                            perPage={PER_PAGE}
                            total={page.points.total}
                        />
                    </>
                )
            }
        </PersonBlock>
    );
}

export const config = defineWidgetConfig({
    id: 'customer-points',
    zone: 'customer.details',
});
