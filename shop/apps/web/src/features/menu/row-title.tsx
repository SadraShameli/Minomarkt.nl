import { SplitTitle } from '~/components/motion/split-title';

export function RowTitle({ children }: { readonly children: string }) {
    return (
        <SplitTitle className="text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance large-text:text-[min(32px,14vw)] desktop:text-[clamp(40px,5vw,72px)]">
            {children}
        </SplitTitle>
    );
}
