import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { MedusaCustomer } from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { AccountPlace } from '@minomarkt/shared/values/people';
import { ExclamationMark } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import { Alert, AlertContent } from '~/components/ui/alert';
import { PageLink } from '~/content/utilities/page-link-list';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readOwnCustomerWithAddresses } from '~/features/account/server/own';
import { SessionPlace } from '~/features/account/server/session-place';
import {
    loadCheckout,
    type LoadedCheckout,
} from '~/features/cart/server/load-cart';
import { cardSettingsOf } from '~/features/order/pay/card-settings';
import { readPassCode } from '~/features/pickup-status/pass-cookie';
import { redirect } from '~/lib/i18n/navigation';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { readPageLinks } from '~/server/content/page-links';
import { readCurrentStatus, readSettings } from '~/server/shop';

import { TEXT_BEAT, TITLE_BEAT } from './beats';
import type { CheckoutFormProps } from './checkout-form';
import { EmptyCheckout } from './empty-checkout';
import { CheckoutForm } from './on-demand';
import { shownRefusal } from './place-order';
import { savedAddressesOf, startCollector } from './start-contact';

type FormStart = Omit<CheckoutFormProps, 'firstCart' | 'loaded'>;

async function readAccount(): Promise<MedusaCustomer | null | Refusal> {
    const answer = await readOwnCustomerWithAddresses();
    if (!isProblem(answer)) {
        return answer.customer;
    }
    return answer.code === ProblemCode.NotAllowed ? null : answer;
}

async function addressOf(link: PageLink): Promise<string> {
    const links = await readPageLinks();
    return links[link]?.address ?? USUAL_ADDRESSES[link];
}

function readAroundCart() {
    return Promise.all([
        readPassCode().then(readCurrentStatus),
        readSettings(),
        readAccount(),
        addressOf(PageLink.Contact),
        addressOf(PageLink.Privacy),
    ]);
}

function formStartOf(
    cart: CartView,
    pickup: LoadedCheckout['pickup'],
    [status, settings, account, contactUrl, privacyUrl]: Awaited<
        ReturnType<typeof readAroundCart>
    >,
): FormStart | ShopProblem {
    if (pickup === null) {
        return { code: ProblemCode.CartEmpty, values: {} };
    }
    if (isProblem(status)) {
        return status;
    }
    if (!status.orderingOn) {
        return {
            code: ProblemCode.OrderingOff,
            values: { reopensAt: status.reopensAt },
        };
    }
    if (isProblem(settings)) {
        return settings;
    }
    if (account !== null && isProblem(account)) {
        return account;
    }
    const { keys, ordering } = settings;
    const addresses = savedAddressesOf(account?.addresses ?? []);
    const { firstName = '', lastName = '', phone = '' } = cart.contact;
    return {
        accountEmail: account?.email ?? null,
        addresses: ordering.showSavedAddresses ? addresses : [],
        card: cardSettingsOf(keys),
        collector: startCollector(
            { firstName, lastName, phone },
            account && {
                firstName: account.first_name ?? '',
                lastName: account.last_name ?? '',
                phone: account.phone ?? '',
            },
            addresses,
        ),
        contactUrl,
        customerId: account?.id ?? null,
        firstPickup: pickup,
        privacyUrl,
        ways: {
            payMethods: ordering.payMethods,
            waysToPay: ordering.waysToPay,
        },
    };
}

async function Closed({ problem }: { readonly problem: ShopProblem }) {
    const [t, words] = await Promise.all([
        getTranslations('checkout'),
        readShopWords(),
    ]);
    const { faults, messages } = shownRefusal(problem, words);
    const isOff = problem.code === ProblemCode.OrderingOff;

    return (
        <>
            <Alert variant="destructive">
                <ExclamationMark />
                <AlertContent>
                    {[...faults.map(({ text }) => text), ...messages].map(
                        (text) => (
                            <p key={text}>{unbroken(text)}</p>
                        ),
                    )}
                </AlertContent>
            </Alert>
            {isOff && (
                <ArrowLink
                    className="mt-space-16-20"
                    link={{
                        title: t('orders'),
                        url: accountAddress(AccountSection.Orders),
                    }}
                />
            )}
        </>
    );
}

async function Heading({
    introduction,
    title,
}: {
    readonly introduction: string;
    readonly title: string;
}) {
    const t = await getTranslations('frame');

    return (
        <header className="mb-4 flex flex-wrap items-baseline justify-between gap-x-space-26-32 gap-y-1 desktop:mb-8">
            <Enter
                beat={TEXT_BEAT}
                className="order-1"
                effect={EntranceEffect.Rise}
            >
                <ArrowLink
                    isBack
                    link={{ title: t('cart'), url: routes.cart }}
                />
            </Enter>
            <PageTitle beat={TITLE_BEAT} title={title} />
            {introduction !== '' && (
                <Enter
                    beat={TEXT_BEAT}
                    className="order-2 max-w-[34em] basis-full"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {unbroken(introduction)}
                </Enter>
            )}
        </header>
    );
}

function CheckoutPanel({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    return (
        <Panels>
            <Panel className={className} isTall tone={PanelTone.Light}>
                {children}
            </Panel>
        </Panels>
    );
}

export async function CheckoutScreen({
    introduction,
    title,
}: {
    readonly introduction: string;
    readonly title: string;
}) {
    const [{ loaded, pickup }, around] = await Promise.all([
        loadCheckout(),
        readAroundCart(),
    ]);
    const { kept, problem } = loaded;
    const locale = await getLocale();
    if (problem?.code === ProblemCode.CartAlreadyOrdered) {
        redirect({ href: problem.values.address, locale });
    }
    if (kept?.cart.openOrder) {
        redirect({
            href: kept.cart.openOrder.address,
            locale,
        });
    }
    if (kept === null || kept?.cart.count === 0) {
        return (
            <CheckoutPanel className="flex flex-col justify-center">
                <EmptyCheckout orderUrl={await addressOf(PageLink.Order)} />
            </CheckoutPanel>
        );
    }
    const start =
        kept === undefined
            ? (problem ?? { code: ProblemCode.Busy, values: {} })
            : formStartOf(kept.cart, pickup, around);

    return (
        <CheckoutPanel>
            <Heading introduction={introduction} title={title} />
            {kept === undefined || 'code' in start ? (
                'code' in start && <Closed problem={start} />
            ) : (
                <>
                    <SessionPlace
                        customerId={start.customerId}
                        signInAddress={accountAddress(
                            AccountSection.Overview,
                            AccountPlace.Checkout,
                        )}
                    />
                    <HandOver
                        answers={[
                            {
                                answer: loaded,
                                queryKey: queryKeys.cart(locale),
                            },
                            {
                                answer: {
                                    closed: null,
                                    pickup: start.firstPickup,
                                },
                                queryKey: queryKeys.checkout(locale),
                            },
                        ]}
                    >
                        <CheckoutForm
                            {...start}
                            firstCart={kept.cart}
                            key={start.customerId}
                            loaded={loaded}
                        />
                    </HandOver>
                </>
            )}
        </CheckoutPanel>
    );
}
