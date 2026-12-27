import type { ReactNode } from 'react';

import { Icon, IconName } from '~/components/icons';
import { InputGroupAddon, InputGroupButton } from '~/components/ui/input-group';
import { cn } from '~/lib/utils';

export const FieldLook = {
    Page: 'page',
    Panel: 'panel',
    Pill: 'pill',
} as const;
export type FieldLook = (typeof FieldLook)[keyof typeof FieldLook];

interface Look {
    readonly clear: string;
    readonly icon: string;
    readonly input: string;
}

const BARE =
    'h-auto rounded-none border-0 bg-transparent has-[[data-slot=input-group-control]:focus-visible]:outline-0 has-[>[data-align=inline-end]]:[&>input]:pr-0 has-[>[data-align=inline-start]]:[&>input]:pl-0 [&_input]:px-0 [&_input]:text-inherit [&_input]:text-ellipsis [&_input]:placeholder:text-inherit [&_input::-webkit-search-cancel-button]:hidden';

const LOOKS: Readonly<Record<FieldLook, Look>> = {
    [FieldLook.Page]: {
        clear: "size-touch rounded-full bg-primary-800 text-white hover:bg-primary-900 desktop:size-14 [&_svg:not([class*='size-'])]:size-5 desktop:[&_svg:not([class*='size-'])]:size-6.5",
        icon: 'size-[calc(clamp(30px,3.4vw,50px)*var(--drawing-scale))] stroke-3',
        input: '@container min-h-14 gap-[11px] pb-[11px] text-inherit [--page-title-size:calc(min(10.26vw,clamp(40px,26.4px+3.17vw,72px))*var(--title-scale))] after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-pill after:bg-current desktop:min-h-22 desktop:gap-5 desktop:pb-5 desktop:after:h-1 low:[--page-title-size:min(clamp(40px,26.4px+3.17vw,72px),9svh)] [&_input]:h-[max(1.15*var(--page-title-size),44px)] [&_input]:text-[length:max(20px,min(var(--page-title-size),(100cqi-100px)/(0.56*max(1,var(--letters)))))] [&_input]:leading-[1.1] [&_input]:font-extrabold [&_input]:tracking-[-0.03em] desktop:[&_input]:text-[length:max(30px,min(var(--page-title-size),(100cqi-160px)/(0.56*max(1,var(--letters)))))]',
    },
    [FieldLook.Panel]: {
        clear: 'h-auto min-h-touch p-0 text-16-18 font-bold hover:bg-transparent',
        icon: 'size-6.5 desktop:size-10',
        input: '@container gap-[11px] border-b-3 border-primary-950 pt-2 pb-space-11-12 hover:border-primary-950 has-[[data-slot=input-group-control]:focus-visible]:border-primary-950 desktop:gap-5 desktop:pt-0 [&_input]:min-h-touch [&_input]:text-[length:max(16px,min(clamp(23px,7.1vw,25px),(100cqi-106px)/(0.56*max(1,var(--letters)))))] [&_input]:leading-[1.2] [&_input]:font-extrabold [&_input]:tracking-[-0.03em] large-text:[&_input]:text-[length:min(23px,8vw)] desktop:[&_input]:text-[length:max(24px,min(clamp(30px,4.4vw,64px),(100cqi-150px)/(0.56*max(1,var(--letters)))))]',
    },
    [FieldLook.Pill]: {
        clear: 'size-touch flex-none rounded-full',
        icon: 'size-size-22-24',
        input: 'gap-1.5 [&_input]:h-touch [&_input]:px-1! [&_input]:text-[16px] [&_input]:font-medium desktop:[&_input]:px-2! desktop:[&_input]:text-[19px] narrow:[&_input]:text-[17px] large-text:[&_input]:text-[min(16px,4.8vw)]',
    },
};

export function inputLook(look: FieldLook): string {
    return cn(BARE, LOOKS[look].input);
}

export function SearchSign({ look }: { readonly look: FieldLook }): ReactNode {
    return (
        <InputGroupAddon className="p-0">
            <Icon className={LOOKS[look].icon} name={IconName.Search} />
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
    return (
        <InputGroupAddon
            align="inline-end"
            className="p-0 has-[>button]:pr-0 noscript:hidden"
        >
            <InputGroupButton
                aria-label="Zoekterm wissen"
                className={LOOKS[look].clear}
                onClick={onClear}
                size={look === FieldLook.Panel ? 'sm' : 'icon-xs'}
            >
                {look === FieldLook.Panel ? (
                    <span className="link-line">Wissen</span>
                ) : (
                    <Icon name={IconName.Close} />
                )}
            </InputGroupButton>
        </InputGroupAddon>
    );
}
