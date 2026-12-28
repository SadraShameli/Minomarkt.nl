'use client';

import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { MessageType, showMessage } from '~/components/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { Button } from '~/components/ui/button';
import { Parameter } from '~/lib/parameters';

import { submitDefault, submitRemoval } from './actions';
import { expectFocus } from './opened-title';
import { OpeningLink } from './opening-link';
import { shownPostcode } from './postcode';
import { ADDRESSES, useAddressChange } from './use-address-change';

const ACTIONS =
    'mt-auto flex min-h-size-44-48 flex-wrap items-center gap-space-9-10';

const SMALL = 'max-desktop:px-4 max-desktop:text-[15px]';

interface AddressCardProps {
    readonly address: MedusaAddress;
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

export function AddressCard({
    address,
    isOnly,
    owner,
    titleId,
}: AddressCardProps) {
    const { id, is_default_shipping: isDefault } = address;
    const t = useTranslations('account.addresses');
    const questionId = useId();
    const [isAsking, setIsAsking] = useState(false);
    const ask = useRef<HTMLButtonElement>(null);
    const keep = useRef<HTMLButtonElement>(null);
    const lines = linesOf(address);
    const name = address.address_name || (lines[0] ?? '');

    function toggle(willAsk: boolean): void {
        flushSync(() => {
            setIsAsking(willAsk);
        });
        (willAsk ? keep : ask).current?.focus();
    }

    const removal = useAddressChange({
        ask: submitRemoval,
        changed: (addresses) =>
            addresses.filter((other) => other.id !== id),
        name: 'remove-address',
        onDone: () => {
            showMessage({ kind: MessageType.Info, text: t('removed') });
            if (isOnly) {
                expectFocus();
            } else {
                document.getElementById(titleId)?.focus();
            }
        },
        owner,
    });
    const choice = useAddressChange({
        ask: submitDefault,
        changed: (addresses) =>
            addresses.map((other) => ({
                ...other,
                is_default_shipping: other.id === id,
            })),
        name: 'default-address',
        onDone: () => {
            showMessage({
                kind: MessageType.Success,
                text: t('defaultChanged'),
            });
            ask.current?.focus({ preventScroll: true });
        },
        owner,
    });
    const isBusy = removal.isBusy || choice.isBusy;

    return (
        <Enter
            className="flex flex-col rounded-[24px] bg-white px-5 py-[18px] desktop:rounded-[32px] desktop:px-8 desktop:pt-[30px] desktop:pb-7"
            effect={EntranceEffect.Card}
            render={<li />}
        >
            <div className="flex min-h-size-44-48 items-center gap-space-12-14">
                <h3 className="-mb-[0.12em] line-clamp-2 min-w-0 pb-[0.12em] text-[23px] leading-[1.05] font-extrabold tracking-[-0.02em] wrap-anywhere desktop:text-[28px] rtl:-mb-[0.16em] rtl:pb-[0.16em]">
                    {name}
                </h3>
                {isDefault && (
                    <span className="text-15-16 font-bold text-primary-700">
                        {t('default')}
                    </span>
                )}
                <Button
                    aria-label={t('removeNamed', { name })}
                    className="ms-auto -me-space-11-12 size-size-44-48 large-text:min-h-size-44-48"
                    onClick={() => toggle(true)}
                    ref={ask}
                    size="icon"
                    variant="ghost"
                >
                    <Trash2 className="size-size-22-24" />
                </Button>
            </div>
            <address className="mt-1 mb-4 grid text-[16px] wrap-anywhere desktop:mt-2 desktop:mb-6 desktop:text-[19px]">
                {lines.map((line, index) => (
                    <span key={index}>
                        <bdi dir={line === address.phone ? 'ltr' : undefined}>
                            {line}
                        </bdi>
                    </span>
                ))}
            </address>
            {isAsking ? (
                <div
                    aria-labelledby={questionId}
                    className={ACTIONS}
                    role="group"
                >
                    <strong
                        className="me-auto text-18-20 font-bold max-desktop:w-full"
                        id={questionId}
                    >
                        {t('removeQuestion')}
                    </strong>
                    <Button
                        className={SMALL}
                        onClick={() => toggle(false)}
                        ref={keep}
                        size="sm"
                        variant="secondary"
                    >
                        {t('cancel')}
                    </Button>
                    <Button
                        aria-disabled={isBusy}
                        className={SMALL}
                        onClick={() => removal.change({ id, owner })}
                        size="sm"
                        variant="dark"
                    >
                        {t('remove')}
                    </Button>
                </div>
            ) : (
                <div className={ACTIONS}>
                    <ButtonLink
                        aria-label={t('editNamed', { name })}
                        as={OpeningLink}
                        className={SMALL}
                        href={`${ADDRESSES}?${Parameter.Edit}=${encodeURIComponent(id)}`}
                        size="sm"
                        variant="dark"
                    >
                        {t('edit')}
                    </ButtonLink>
                    {!isDefault && (
                        <Button
                            aria-disabled={isBusy}
                            aria-label={t('makeDefaultNamed', { name })}
                            className={SMALL}
                            onClick={() => choice.change({ id, owner })}
                            size="sm"
                            variant="secondary"
                        >
                            {t('makeDefault')}
                        </Button>
                    )}
                </div>
            )}
        </Enter>
    );
}
