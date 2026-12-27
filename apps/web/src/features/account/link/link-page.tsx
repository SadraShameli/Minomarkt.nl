import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { AccountPlace, LinkKind } from '@minomarkt/shared/values/people';
import { getLocale, getTranslations } from 'next-intl/server';

import { wholeEmailWord } from '~/components/page/title-measure';
import { PartMessages } from '~/components/part-messages';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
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

import { type LinkMoment, linkPageOf } from './link-address';
import { LinkColumn } from './link-column';
import { readLinkCode } from './link-cookie';
import { deadLinkText, textsOfLink } from './link-texts';

const NO_LINK: Refusal = { code: ProblemCode.LinkUnknown, values: {} };

interface WayOut {
    readonly address: string;
    readonly text: string;
}

async function waysOut(moment: LinkMoment): Promise<readonly WayOut[]> {
    const t = await getTranslations('link');
    if (moment === AccountMoment.EmailUndo) {
        const { contact } = await readPageLinks();
        return [
            {
                address: contact?.address ?? USUAL_ADDRESSES.contact,
                text: t('dead.contact'),
            },
        ];
    }
    if (moment === AccountMoment.EmailChange) {
        return [
            {
                address: accountAddress(AccountSection.Details),
                text: t('dead.details'),
            },
        ];
    }
    return [
        {
            address: accountAddress(AccountSection.Overview),
            text: t('toAccount'),
        },
        {
            address: routes.account.password,
            text: t('dead.newPassword'),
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
    const [t, faults, problems] = await Promise.all([
        getTranslations('link'),
        getTranslations('faults'),
        getTranslations('problems.account'),
    ]);
    const about = moment ?? AccountMoment.Privacy;
    const reason =
        deadLinkText(t, problem, about) ??
        accountProblemText(problems, problem, about);
    const text = reason ?? faults('general');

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
                title={t(reason === null ? 'dead.myAccount' : 'dead.title')}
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
    const [{ privacy }, t] = await Promise.all([
        readPageLinks(),
        getTranslations('link'),
    ]);

    return t.rich('privacy', {
        link: (words) => (
            <Link
                className="link-line-always font-bold"
                href={privacy?.address ?? USUAL_ADDRESSES.privacy}
            >
                {words}
            </Link>
        ),
    });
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
    const t = await getTranslations('link');
    if (!isProblem(link) && link.needsSignIn) {
        return (
            <SignInPage
                address={linkPageOf(AccountMoment.EmailChange)}
                heading={t('signInFirst.title')}
                notice={t('signInFirst.text')}
                returnTo={AccountPlace.Details}
            />
        );
    }
    const texts = isProblem(link) ? null : textsOfLink(t, link);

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
                <PartMessages parts={['link']}>
                    <LinkColumn
                        email={link.email}
                        kind={link.kind}
                        privacyLink={<PrivacyLink />}
                        texts={texts}
                    />
                </PartMessages>
            )}
        </AuthFrame>
    );
}
