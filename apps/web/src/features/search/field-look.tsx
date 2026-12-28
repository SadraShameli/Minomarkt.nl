import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { InputGroupAddon, InputGroupButton } from '~/components/ui/input-group';
import { cn } from '~/lib/utils';

export const FieldLook = {
    Page: 'page',
    Panel: 'panel',
} as const;
export type FieldLook = (typeof FieldLook)[keyof typeof FieldLook];

interface Look {
    readonly clear: string;
    readonly icon: string;
    readonly input: string;
}

const BARE =
    'h-auto rounded-none border-0 bg-transparent has-[[data-slot=input-group-control]:focus-visible]:outline-0 after:absolute after:inset-x-0 after:top-[calc(100%-var(--line))] after:h-(--line) after:bg-current has-[[data-slot=input-group-control]:focus-visible]:shadow-[inset_0_calc(-1px-var(--line))_0_currentColor] has-[>[data-align=inline-end]]:[&>input]:pe-0 has-[>[data-align=inline-start]]:[&>input]:ps-0 [&_input]:px-0 [&_input]:text-inherit [&_input]:text-ellipsis [&_input]:placeholder:text-inherit [&_input::-webkit-search-cancel-button]:hidden';

const LOOKS: Readonly<Record<FieldLook, Look>> = {
    [FieldLook.Page]: {
        clear: "size-touch rounded-full bg-primary-800 text-white hover:bg-primary-900 desktop:size-14 [&_svg:not([class*='size-'])]:size-5 desktop:[&_svg:not([class*='size-'])]:size-6.5",
        icon: 'size-[calc(clamp(30px,3.4vw,50px)*var(--drawing-scale))] stroke-3',
        input: '@container min-h-14 gap-[11px] pb-[11px] text-inherit [--page-title-size:calc(min(10.26vw,clamp(40px,26.4px+3.17vw,72px))*var(--title-scale))] [--line:2px] after:rounded-pill desktop:min-h-22 desktop:gap-5 desktop:pb-5 desktop:[--line:4px] low:[--page-title-size:min(clamp(40px,26.4px+3.17vw,72px),9svh)] [&_input]:h-[max(1.15*var(--page-title-size),44px)] [&_input]:text-[length:max(20px,min(var(--page-title-size),(100cqi-100px)/(0.56*max(1,var(--letters)))))] [&_input]:leading-[1.1] [&_input]:font-extrabold [&_input]:tracking-[-0.03em] desktop:[&_input]:text-[length:max(30px,min(var(--page-title-size),(100cqi-160px)/(0.56*max(1,var(--letters)))))]',
    },
    [FieldLook.Panel]: {
        clear: 'h-auto min-h-touch p-0 text-16-18 font-bold hover:bg-transparent',
        icon: 'size-6.5 desktop:size-10',
        input: '@container gap-[11px] pt-2 pb-[calc(var(--spacing-space-11-12)+var(--line))] [--line:2px] desktop:gap-5 desktop:pt-0 desktop:[--line:3px] [&_input]:min-h-touch [&_input]:text-[length:max(16px,min(clamp(23px,7.1vw,25px),(100cqi-106px)/(0.56*max(1,var(--letters)))))] [&_input]:leading-[1.2] [&_input]:font-extrabold [&_input]:tracking-[-0.03em] large-text:[&_input]:text-[length:min(23px,8vw)] desktop:[&_input]:text-[length:max(24px,min(clamp(30px,4.4vw,64px),(100cqi-150px)/(0.56*max(1,var(--letters)))))]',
    },
};

export function inputLook(look: FieldLook): string {
    return cn(BARE, LOOKS[look].input);
}

export function SearchSign({ look }: { readonly look: FieldLook }): ReactNode {
    return (
        <InputGroupAddon className="p-0">
            <Search className={LOOKS[look].icon} />
        </InputGroupAddon>
    );
}

export function ClearButton({
    look,
    onClear,
}: {
    readonly look: FieldLook;
    readonly onClear: () => void;
}): ReactNode {
    const common = useTranslations('common');
    const t = useTranslations('search');

    return (
        <InputGroupAddon
            align="inline-end"
            className="p-0 has-[>button]:pe-0 noscript:hidden"
        >
            <InputGroupButton
                aria-label={common('clearSearch')}
                className={LOOKS[look].clear}
                onClick={onClear}
                size={look === FieldLook.Panel ? 'sm' : 'icon-xs'}
            >
                {look === FieldLook.Panel ? (
                    <span className="link-line">{t('clear')}</span>
                ) : (
                    <X />
                )}
            </InputGroupButton>
        </InputGroupAddon>
    );
}
