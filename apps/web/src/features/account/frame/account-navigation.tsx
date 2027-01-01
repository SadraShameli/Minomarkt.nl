import { CircleStar, Heart, House, ReceiptText, User } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { GlidingMarker } from '~/components/motion/gliding-marker';
import { navigationMenuLinkLook } from '~/components/ui/navigation-menu-look';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import { LinksWithArrows } from './links-with-arrows';
import { accountAddress, AccountSection, currentMark } from './sections';
import { SignOut } from './sign-out';

const LINKS = [
    {
        icon: House,
        label: 'overview',
        section: AccountSection.Overview,
    },
    {
        icon: ReceiptText,
        label: 'orders',
        section: AccountSection.Orders,
    },
    {
        icon: CircleStar,
        label: 'points',
        shortLabel: 'pointsShort',
        section: AccountSection.Points,
    },
    {
        icon: Heart,
        label: 'saved',
        section: AccountSection.Saved,
    },
    {
        icon: User,
        label: 'details',
        section: AccountSection.Details,
    },
] as const;

const TABS = [
    { label: 'details', section: AccountSection.Details },
    { label: 'addresses', section: AccountSection.Addresses },
    { label: 'preferences', section: AccountSection.Preferences },
] as const;

const ICON_WIDTH = 'w-[calc(clamp(46px,13vw,58px)*var(--drawing-scale))]';

const LINK =
    'relative flex min-w-touch flex-col items-center gap-[5px] rounded-md p-0 text-[14px] leading-[1.2] font-bold tracking-normal whitespace-nowrap transition-colors max-[379px]:text-[13px] max-[379px]:tracking-[-0.01em] max-[349px]:text-[12px] max-[349px]:tracking-[-0.03em] desktop:h-12 desktop:flex-row desktop:rounded-pill desktop:px-[clamp(14px,2.2vw,22px)] desktop:text-[18px] desktop:hover:bg-current/12 desktop:focus-visible:rounded-pill [&>span]:contents';

const MARKER = 'rounded-pill bg-(--account-marker)';

const CHOSEN_LINK =
    'desktop:text-(--account-marker-ink) desktop:hover:bg-transparent';

const TAB =
    'relative grid h-size-44-50 place-items-center rounded-pill text-[clamp(15px,4vw,16px)] font-bold tracking-[-0.01em] transition-colors hover:bg-primary-200 focus-visible:rounded-pill desktop:text-[18px]';

interface AccountNavigationProps {
    readonly section: AccountSection;
    readonly showsPoints: boolean;
}

export function AccountNavigation({
    section,
    showsPoints,
}: AccountNavigationProps) {
    const t = useTranslations('account.frame');
    const links = LINKS.filter(
        (link) => showsPoints || link.section !== AccountSection.Points,
    );

    return (
        <div className="mb-[calc(8px+var(--account-room)*0.112)] flex items-center justify-between desktop:mb-[calc(16px+var(--account-room)*0.133)]">
            <nav
                aria-label={t('navigation.label')}
                className="relative isolate flex w-full items-center desktop:w-auto"
            >
                <LinksWithArrows className="flex flex-1 items-center justify-between max-[349px]:-mx-1.5 desktop:flex-none desktop:justify-start desktop:gap-1.5">
                    {links.map((entry) => {
                        const {
                            icon: Icon,
                            label,
                            section: target,
                            ...link
                        } = entry;
                        const mark = currentMark(target, section);
                        const isChosen = mark !== undefined;
                        return (
                            <li key={target}>
                                <Link
                                    aria-current={mark}
                                    className={cn(
                                        navigationMenuLinkLook,
                                        LINK,
                                        isChosen && CHOSEN_LINK,
                                    )}
                                    href={accountAddress(target)}
                                >
                                    <span className="link-line">
                                        {isChosen && (
                                            <GlidingMarker
                                                className={cn(
                                                    MARKER,
                                                    'inset-x-0 top-0 mx-auto h-9 desktop:inset-0 desktop:h-auto desktop:w-auto',
                                                    ICON_WIDTH,
                                                )}
                                                name="account-navigation"
                                            />
                                        )}
                                        <span
                                            className={cn(
                                                'grid h-9 place-items-center transition-colors duration-300 desktop:hidden [&_svg]:size-size-20-23',
                                                ICON_WIDTH,
                                                isChosen &&
                                                    'text-(--account-marker-ink)',
                                            )}
                                        >
                                            <Icon />
                                        </span>
                                        <span>
                                            {'shortLabel' in link ? (
                                                <>
                                                    <span className="desktop:hidden">
                                                        {t(
                                                            `navigation.${link.shortLabel}`,
                                                        )}
                                                    </span>
                                                    <span className="hidden desktop:inline">
                                                        {t(
                                                            `navigation.${label}`,
                                                        )}
                                                    </span>
                                                </>
                                            ) : (
                                                t(`navigation.${label}`)
                                            )}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </LinksWithArrows>
            </nav>
            <SignOut className="hidden desktop:block">{t('signOut')}</SignOut>
        </div>
    );
}

export function hasTabs(section: AccountSection): boolean {
    return TABS.some((tab) => tab.section === section);
}

export function AccountTabs({ section }: { readonly section: AccountSection }) {
    const t = useTranslations('account.frame.tabs');

    return (
        <nav
            className="relative isolate mt-4 grid max-w-[620px] grid-cols-[1.4fr_1fr_1.15fr] gap-1 rounded-pill bg-white p-[5px] desktop:mt-10 desktop:grid-cols-3 narrow:max-w-[min(620px,100%-212px)]"
            aria-label={t('label')}
        >
            {TABS.map(({ label, section: target }) => {
                const isChosen = target === section;
                return (
                    <Link
                        aria-current={isChosen ? 'page' : undefined}
                        className={cn(
                            TAB,
                            isChosen &&
                                'text-(--account-marker-ink) hover:bg-transparent',
                        )}
                        href={accountAddress(target)}
                        key={target}
                    >
                        {isChosen && (
                            <GlidingMarker
                                className={cn(MARKER, 'inset-0')}
                                name="account-tabs"
                            />
                        )}
                        {t(label)}
                    </Link>
                );
            })}
        </nav>
    );
}
