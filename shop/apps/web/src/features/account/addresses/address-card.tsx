'use client';

import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Icon, IconName } from '~/components/icons';
import { MessageType, showMessage } from '~/components/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Button, buttonVariants } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { accountAddress, AccountSection } from '../frame/sections';
import {
    makeDefaultWithoutScripts,
    removeWithoutScripts,
    submitDefault,
    submitRemoval,
} from './actions';
import { expectFocus, OpeningLink } from './opened-title';
import { shownPostcode } from './schema';
import { useAddressChange } from './use-address-change';

const ADDRESSES = accountAddress(AccountSection.Addresses);

const ACTIONS =
    'mt-auto flex min-h-size-48 flex-wrap items-center gap-space-10';

const SMALL = 'max-desktop:px-4 max-desktop:text-[15px]';

interface AddressCardProps {
    readonly address: MedusaAddress;
    readonly isAskedToRemove: boolean;
    readonly isOnly: boolean;
    readonly owner: Id;
    readonly titleId: string;
}

function joined(...parts: readonly (string | null)[]): string {
    return parts.filter(Boolean).join(' ');
}

function linesOf(address: MedusaAddress): string[] {
    return [
        joined(address.first_name, address.last_name),
        address.company ?? '',
        joined(address.address_1, address.address_2),
        joined(shownPostcode(address.postal_code ?? ''), address.city),
        address.phone ?? '',
    ].filter((line) => line !== '');
}

function HiddenAddress({ id, owner }: Record<'id' | 'owner', Id>) {
    return (
        <>
            <input name="id" type="hidden" value={id} />
            <input name="owner" type="hidden" value={owner} />
        </>
    );
}

export function AddressCard({
    address,
    isAskedToRemove,
    isOnly,
    owner,
    titleId,
}: AddressCardProps) {
    const { id, is_default_shipping: isDefault } = address;
    const router = useRouter();
    const questionId = useId();
    const [isAsking, setIsAsking] = useState(isAskedToRemove);
    const { change, isBusy } = useAddressChange();
    const ask = useRef<HTMLAnchorElement>(null);
    const keep = useRef<HTMLAnchorElement>(null);
    const lines = linesOf(address);
    const name = address.address_name || (lines[0] ?? '');
    const query = encodeURIComponent(id);

    function toggle(willAsk: boolean): void {
        flushSync(() => {
            setIsAsking(willAsk);
        });
        (willAsk ? keep : ask).current?.focus();
    }

    function remove(): void {
        void change({
            ask: () => submitRemoval({ id, owner }),
            onDone: () => {
                showMessage({
                    kind: MessageType.Info,
                    text: 'Adres verwijderd.',
                });
                document.getElementById(titleId)?.focus();
                if (isOnly) {
                    expectFocus();
                }
                router.replace(ADDRESSES, { scroll: false });
                router.refresh();
            },
        });
    }

    function makeDefault(): void {
        void change({
            ask: () => submitDefault({ id, owner }),
            onDone: () => {
                showMessage({
                    kind: MessageType.Success,
                    text: 'Standaardadres bijgewerkt.',
                });
                ask.current?.focus({ preventScroll: true });
                router.refresh();
            },
        });
    }

    return (
        <Enter
            className="flex flex-col rounded-[24px] bg-white px-5 py-[18px] desktop:rounded-[32px] desktop:px-8 desktop:pt-[30px] desktop:pb-7"
            effect={EntranceEffect.Card}
            render={<li />}
        >
            <div className="flex min-h-size-48 items-center gap-space-14">
                <h3 className="-mb-[0.12em] line-clamp-2 min-w-0 pb-[0.12em] text-[23px] leading-[1.05] font-extrabold tracking-[-0.02em] wrap-anywhere desktop:text-[28px]">
                    {name}
                </h3>
                {isDefault && (
                    <span className="text-16 font-bold text-primary-700">
                        Standaard
                    </span>
                )}
                <Link
                    aria-label={`Verwijder adres: ${name}`}
                    className="-mr-space-12 ml-auto grid size-size-48 flex-none place-items-center rounded-full transition-colors hover:bg-primary-100 focus-visible:rounded-full [&>svg]:size-size-24"
                    href={`${ADDRESSES}?delete=${query}`}
                    onNavigate={(event) => {
                        event.preventDefault();
                        toggle(true);
                    }}
                    prefetch={false}
                    ref={ask}
                    scroll={false}
                >
                    <Icon name={IconName.Trash} />
                </Link>
            </div>
            <address className="mt-1 mb-4 grid text-[16px] wrap-anywhere desktop:mt-2 desktop:mb-6 desktop:text-[19px]">
                {lines.map((line, index) => (
                    <span key={index}>{line}</span>
                ))}
            </address>
            {isAsking ? (
                <div
                    aria-labelledby={questionId}
                    className={ACTIONS}
                    role="group"
                >
                    <strong
                        className="mr-auto text-20 font-bold max-desktop:w-full"
                        id={questionId}
                    >
                        Adres verwijderen?
                    </strong>
                    <Link
                        className={buttonVariants({
                            className: SMALL,
                            size: 'sm',
                            variant: 'secondary',
                        })}
                        href={ADDRESSES}
                        onNavigate={(event) => {
                            event.preventDefault();
                            toggle(false);
                        }}
                        prefetch={false}
                        ref={keep}
                        scroll={false}
                    >
                        Annuleren
                    </Link>
                    <form
                        action={removeWithoutScripts}
                        onSubmit={(event) => {
                            event.preventDefault();
                            remove();
                        }}
                    >
                        <HiddenAddress id={id} owner={owner} />
                        <Button
                            aria-disabled={isBusy}
                            className={SMALL}
                            size="sm"
                            type="submit"
                            variant="dark"
                        >
                            Verwijderen
                        </Button>
                    </form>
                </div>
            ) : (
                <div className={ACTIONS}>
                    <OpeningLink
                        aria-label={`Bewerk adres: ${name}`}
                        className={cn(
                            buttonVariants({ size: 'sm', variant: 'dark' }),
                            SMALL,
                        )}
                        href={`${ADDRESSES}?edit=${query}`}
                    >
                        Bewerken
                    </OpeningLink>
                    {!isDefault && (
                        <form
                            action={makeDefaultWithoutScripts}
                            onSubmit={(event) => {
                                event.preventDefault();
                                makeDefault();
                            }}
                        >
                            <HiddenAddress id={id} owner={owner} />
                            <Button
                                aria-disabled={isBusy}
                                aria-label={`Maak ${name} het standaardadres`}
                                className={SMALL}
                                size="sm"
                                type="submit"
                                variant="secondary"
                            >
                                Maak standaard
                            </Button>
                        </form>
                    )}
                </div>
            )}
        </Enter>
    );
}
