import { useRender } from '@base-ui/react/use-render';
import type { ReactElement } from 'react';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { Fact } from './fact-values';

const LIST =
    'mt-[calc(var(--fact-size)*0.36+clamp(6px,1.4svh,var(--spacing-space-12-14)))] grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-space-11-12 [--fact-size:clamp(62px,9.6svh,92px)] max-desktop:mt-[23px] max-desktop:mb-4 max-desktop:grid-flow-row max-desktop:grid-cols-2 max-desktop:gap-[9px] low:[--fact-size:58px] narrow:gap-2 large-text:grid-cols-[minmax(0,1fr)]';

const ITEM =
    'flex flex-col items-center gap-2 rounded-corner-19-22 bg-primary-100 px-1.5 pb-space-11-13 text-center text-16-18 leading-[1.1] font-bold text-primary-950 max-desktop:min-h-[66px] max-desktop:flex-row max-desktop:justify-start max-desktop:py-2 max-desktop:pe-2 max-desktop:ps-[9px] max-desktop:text-start max-desktop:text-[clamp(15px,4.25vw,17px)] max-desktop:last:odd:col-span-full max-[349px]:gap-1.5 max-[349px]:pe-1 max-[349px]:ps-1.5 max-[349px]:text-[14px] low:gap-1.25 low:rounded-[18px] low:pb-[9px] low:text-[16px] narrow:text-[15px]';

const DRAWING =
    '-mt-[calc(var(--fact-size)*0.36)] h-(--fact-size) max-desktop:mt-0 max-desktop:h-[46px] max-desktop:w-11 max-desktop:flex-none max-[349px]:h-[42px] max-[349px]:w-[38px] [&_svg]:h-full [&_svg]:w-auto max-desktop:[&_svg]:w-full';

function FactItem({
    fact: { description, drawing, label, link },
    item,
}: {
    readonly fact: Fact;
    readonly item: ReactElement;
}) {
    const word = unbroken(label);
    const words =
        description === '' ? (
            word
        ) : (
            <>
                <span aria-hidden>{word}</span>
                <span className="sr-only">{description}</span>
            </>
        );

    return useRender({
        defaultTagName: 'li',
        props: {
            children: (
                <>
                    {drawing && (
                        <NamedDrawing className={DRAWING} name={drawing} />
                    )}
                    {link ? (
                        <Link
                            className="outline-none after:absolute after:inset-0 after:rounded-corner-19-22 focus-visible:after:outline-3 focus-visible:after:outline-offset-2"
                            href={link.address}
                        >
                            <span className="link-line-always">{words}</span>
                        </Link>
                    ) : (
                        <span>{words}</span>
                    )}
                </>
            ),
            className: cn(ITEM, link && 'relative'),
            ...(drawing && { 'data-drawing-area': '' }),
        },
        render: item,
    });
}

export function Facts({
    className,
    facts,
    item = <li />,
}: {
    readonly className?: string | undefined;
    readonly facts: readonly Fact[];
    readonly item?: ReactElement;
}) {
    return (
        facts.length > 0 && (
            <ul className={cn(LIST, className)}>
                {facts.map((fact) => (
                    <FactItem fact={fact} item={item} key={fact.id} />
                ))}
            </ul>
        )
    );
}
