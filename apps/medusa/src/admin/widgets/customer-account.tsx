import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button } from '@medusajs/ui';
import { dateText, momentText } from '@minomarkt/shared/format';
import { ActorKind, SignInWay } from '@minomarkt/shared/values/people';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { AddressBook } from '~/admin/components/customers/address-book';
import { Line, PersonBlock, Row } from '~/admin/components/customers/block';
import { ClaimOrderDrawer } from '~/admin/components/customers/claim-order-drawer';
import { CorrectionDrawer } from '~/admin/components/customers/correction-drawer';
import { useCorrection } from '~/admin/components/customers/use-correction';
import { CUSTOMER_ADDRESSES, type PersonPage } from '~/admin/lib/customers/api';
import { CorrectionWork } from '~/workflows/customers/correction-input';

const Corrected = z.object({ customerId: z.string() });

type Person = PersonPage['person'];

function Facts({ person }: { readonly person: Person }) {
    const { t } = useTranslation('customers');
    const { customerSince, lastSignInAt, signInWays } = person;
    return (
        <dl className="divide-y">
            {customerSince && (
                <Row label={t('account.since')}>{dateText(customerSince)}</Row>
            )}
            <Row label={t('account.ways')}>
                {signInWays.length === 0
                    ? t('account.noWay')
                    : signInWays
                          .map((way) => t(`account.wayNames.${way}`))
                          .join(', ')}
            </Row>
            <Row label={t('account.email')}>
                {t(
                    person.emailConfirmed
                        ? 'account.confirmed'
                        : 'account.unconfirmed',
                )}
            </Row>
            <Row label={t('account.lastSignIn')}>
                {lastSignInAt
                    ? momentText(lastSignInAt)
                    : t('account.neverSignedIn')}
            </Row>
        </dl>
    );
}

function AccountActions({
    customerId,
    person,
}: {
    readonly customerId: string;
    readonly person: Person;
}) {
    const { t } = useTranslation('customers');
    const { correct, isRunning } = useCorrection();
    const { email, firstName, lastName, phone } = person.contact;
    const address = CUSTOMER_ADDRESSES.customer(customerId);
    const hasOtherWay = person.signInWays.some(
        (way) => way !== SignInWay.Google,
    );
    return (
        <div className="flex flex-wrap gap-2 px-6 py-4">
            <CorrectionDrawer
                initial={{ firstName, lastName, phone }}
                key={`${firstName}:${lastName}:${phone}`}
                send={(values) => ({
                    address,
                    body: {
                        ...values,
                        seen: { firstName, lastName, phone },
                        work: CorrectionWork.Details,
                    },
                })}
                title={t('account.changeDetails')}
            >
                <Button size="small" variant="secondary">
                    {t('account.changeDetails')}
                </Button>
            </CorrectionDrawer>
            <CorrectionDrawer
                initial={{ email: email ?? '' }}
                key={email}
                send={(values) => ({
                    address,
                    body: { ...values, work: CorrectionWork.Email },
                })}
                title={t('account.changeEmail')}
            >
                <Button size="small" variant="secondary">
                    {t('account.changeEmail')}
                </Button>
            </CorrectionDrawer>
            <Button
                isLoading={isRunning}
                onClick={() =>
                    void correct({
                        address,
                        body: { work: CorrectionWork.PasswordLink },
                        title: t('account.sendPasswordLink'),
                    })
                }
                size="small"
                variant="secondary"
            >
                {t('account.sendPasswordLink')}
            </Button>
            <Button
                isLoading={isRunning}
                onClick={() =>
                    void correct({
                        address,
                        body: { work: CorrectionWork.SignOut },
                        title: t('account.signOut'),
                    })
                }
                size="small"
                variant="secondary"
            >
                {t('account.signOut')}
            </Button>
            {person.signInWays.includes(SignInWay.Google) && (
                <Button
                    isLoading={isRunning}
                    onClick={() =>
                        void correct({
                            address,
                            body: {
                                withPasswordLink: !hasOtherWay,
                                work: CorrectionWork.Google,
                            },
                            title: t('account.disconnectGoogle'),
                        })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('account.disconnectGoogle')}
                </Button>
            )}
            <ClaimOrderDrawer customerId={customerId} />
        </div>
    );
}

function GuestActions({ customerId }: { readonly customerId: string }) {
    const { t } = useTranslation('customers');
    const navigate = useNavigate();
    const { correct, isRunning } = useCorrection();

    async function make(): Promise<void> {
        const made = Corrected.safeParse(
            await correct({
                address: CUSTOMER_ADDRESSES.customer(customerId),
                body: { work: CorrectionWork.Account },
                title: t('account.make'),
            }),
        );
        if (made.success) {
            void navigate(
                `/customers/${encodeURIComponent(made.data.customerId)}`,
            );
        }
    }

    return (
        <div className="px-6 py-4">
            <Button
                isLoading={isRunning}
                onClick={() => void make()}
                size="small"
                variant="secondary"
            >
                {t('account.make')}
            </Button>
        </div>
    );
}

export default function CustomerAccount({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    const { t } = useTranslation('customers');
    return (
        <PersonBlock person={id} title={t('account.title')}>
            {({ account, person }) =>
                account === null || person.kind !== ActorKind.Customer ? (
                    <>
                        <Line>{t('account.guest')}</Line>
                        {!person.sameEmailAsAnother && (
                            <OwnerOnly>
                                <GuestActions customerId={id} />
                            </OwnerOnly>
                        )}
                    </>
                ) : (
                    <>
                        <Facts person={person} />
                        <OwnerOnly>
                            <AccountActions customerId={id} person={person} />
                        </OwnerOnly>
                        <AddressBook
                            addresses={account.addresses}
                            customerId={id}
                        />
                    </>
                )
            }
        </PersonBlock>
    );
}

export const config = defineWidgetConfig({
    id: 'customer-account',
    zone: 'customer.details.side',
});
