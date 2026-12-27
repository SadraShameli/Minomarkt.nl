'use client';

import { Panel, Panels } from '~/components/page/panels';
import { Skeleton } from '~/components/ui/skeleton';
import {
    ACCOUNT_OPENING,
    ACCOUNT_ROOM,
} from '~/features/account/frame/account-frame';
import { AccountNavigation } from '~/features/account/frame/account-navigation';
import { useKnownVisitor } from '~/features/account/frame/known-visitor';
import { NeedsScripts } from '~/features/account/frame/needs-scripts';
import { SECTION_LOOKS } from '~/features/account/frame/section-looks';
import type { AccountSection } from '~/features/account/frame/sections';
import { cn } from '~/lib/utils';

const CARDS = [0, 1, 2] as const;

const FADES =
    'motion-safe:animate-in motion-safe:duration-380 motion-safe:fade-in';

export function AccountWaiting({
    section,
}: {
    readonly section: AccountSection;
}) {
    const { isSignedIn, showsPoints } = useKnownVisitor();

    return (
        <Panels aria-busy className={ACCOUNT_ROOM}>
            <Panel
                className={ACCOUNT_OPENING}
                tone={SECTION_LOOKS[section].tone}
            >
                <NeedsScripts />
                <span className="sr-only" role="status">
                    Even geduld
                </span>
                {isSignedIn && (
                    <AccountNavigation
                        section={section}
                        showsPoints={showsPoints}
                    />
                )}
                <div aria-hidden className="h-size-104-120" />
            </Panel>
            <Panel>
                <div
                    aria-hidden
                    className={cn(
                        'grid gap-space-11-12 noscript:hidden',
                        FADES,
                    )}
                >
                    {CARDS.map((card) => (
                        <Skeleton
                            className="h-size-104-120 rounded-[24px] desktop:h-size-146-170 desktop:rounded-[32px]"
                            key={card}
                        />
                    ))}
                </div>
            </Panel>
        </Panels>
    );
}
