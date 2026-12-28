import { SplitTitle } from '~/components/motion/split-title';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

const TITLE =
    'text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[clamp(40px,5vw,72px)] large-text:text-[min(32px,13.5vw)]';

export function PanelTitle({
    children,
    className,
}: {
    readonly children: string;
    readonly className?: string;
}) {
    return (
        children !== '' && (
            <SplitTitle className={cn(TITLE, className)}>
                {unbroken(children)}
            </SplitTitle>
        )
    );
}
