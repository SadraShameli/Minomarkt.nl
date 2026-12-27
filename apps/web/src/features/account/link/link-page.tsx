import 'server-only';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind } from '@minomarkt/shared/values/people';
import { getLocale } from 'next-intl/server';

import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readOwnAccount } from '~/features/account/server/own';
import { AuthCard } from '~/features/account/sign-in/auth-card';
import { AuthFrame } from '~/features/account/sign-in/auth-frame';
import {
    AUTH_INTRODUCTION,
    AUTH_LINK,
} from '~/features/account/sign-in/auth-look';
import { AuthTitle } from '~/features/account/sign-in/auth-title';
import { SignInPage } from '~/features/account/sign-in/sign-in-page';
import { Link, redirect } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { readPageLinks } from '~/server/content/page-links';
import { lookAtLink, readSettings } from '~/server/shop';

import type { LinkMoment } from './link-address';
import { LinkColumn } from './link-column';
import { readLinkCode } from './link-cookie';
import { textsOfLink } from './link-texts';

const NO_LINK: Refusal = { code: ProblemCode.LinkUnknown, values: {} };

interface WayOut {
    readonly address: string;
    readonly text: string;
}

async function waysOut(moment: LinkMoment): Promise<readonly WayOut[]> {
    if (moment === AccountMoment.EmailUndo) {
        const { contact } = await readPageLinks();
        return [
            {
                address: contact?.address ?? USUAL_ADDRESSES.contact,
                text: 'Neem contact op',
            },
        ];
    }
    if (moment === AccountMoment.EmailChange) {
        return [
            {
                address: accountAddress(AccountSection.Details),
                text: 'Naar je gegevens',
            },
        ];
    }
    return [
        {
            address: accountAddress(AccountSection.Overview),
            text: 'Naar je account',
        },
        {
            address: routes.account.password,
            text: 'Nieuw wachtwoord aanvragen',
        },
    ];
}

async function DeadLink({
    moment,
    problem,
}: {
    readonly moment: LinkMoment;
    readonly problem: ShopProblem;
}) {
    const reason = accountProblemText(problem, moment ?? AccountMoment.Privacy);
    const text = reason ?? GENERAL_FAULT;

    if (moment === AccountMoment.SignIn) {
        const account =
            problem.code === ProblemCode.LinkUsed
                ? await readOwnAccount()
                : problem;
        return isProblem(account) ? (
            <SignInPage notice={text} returnTo={AccountPlace.Dashboard} />
        ) : (
            redirect({
                href: accountAddress(AccountSection.Overview),
                locale: await getLocale(),
            })
        );
    }

    return (
        <>
            <AuthTitle
                title={
                    reason === null ? 'Mijn account' : 'Deze link werkt niet'
                }
            />
            <AuthCard>
                <p className={AUTH_INTRODUCTION} role="alert">
                    {wholeEmailWord(text)}
                </p>
                <div className="flex flex-wrap gap-x-space-16-20">
                    {(await waysOut(moment)).map((way) => (
                        <Link
                            className={AUTH_LINK}
                            href={way.address}
                            key={way.address}
                        >
                            <span className="link-line-always">{way.text}</span>
                        </Link>
                    ))}
                </div>
            </AuthCard>
        </>
    );
}

async function PrivacyLink() {
    const { privacy } = await readPageLinks();

    return (
        <>
            Lees in ons{' '}
            <Link
                className="link-line-always font-bold"
                href={privacy?.address ?? USUAL_ADDRESSES.privacy}
            >
                privacybeleid
            </Link>{' '}
            wat we met je gegevens doen.
        </>
    );
}

export async function LinkPage({ moment }: { readonly moment: LinkMoment }) {
    const code = await readLinkCode();
    const [link, settings] = await Promise.all([
        code === null ? NO_LINK : lookAtLink({ code }),
        readSettings(),
    ]);
    if (!isProblem(link) && link.kind === LinkKind.SetPassword) {
        redirect({ href: routes.account.password, locale: await getLocale() });
    }
    const texts = isProblem(link) ? null : textsOfLink(link);

    if (isProblem(link) && moment === AccountMoment.SignIn) {
        return <DeadLink moment={moment} problem={link} />;
    }

    return (
        <AuthFrame
            showsPoints={!isProblem(settings) && settings.points.enabled}
        >
            {isProblem(link) || texts === null ? (
                <DeadLink
                    moment={moment}
                    problem={isProblem(link) ? link : NO_LINK}
                />
            ) : (
                <LinkColumn
                    email={link.email}
                    kind={link.kind}
                    privacyLink={<PrivacyLink />}
                    texts={texts}
                />
            )}
        </AuthFrame>
    );
}
