import type { MotionStyle } from '~/components/motion/timing';
import type {
    OrderTitleText,
    OrderTitleVariant,
} from '~/features/account/orders/order-title-text';

function roomStyle({ fitsFrom, fitsUntil }: OrderTitleVariant): MotionStyle {
    return {
        '--fits-from': String(fitsFrom),
        '--fits-until': String(fitsUntil),
    };
}

const VARIANT = [
    '[--line-room:calc(100cqi-var(--fits-from)*0.48em)]',
    '[--line-spare:calc(var(--fits-until)*0.48em-100cqi)]',
    '[--height:min(max(0px,var(--line-room)*999+1px),max(0px,var(--line-spare)*999),2.4em)]',
    '[--tail:min(0.16em,var(--height))]',
    '-mb-(--tail) line-clamp-2 max-h-(--height) pb-(--tail) text-balance',
].join(' ');

export function OrderTitle({ title }: { readonly title: OrderTitleText }) {
    return (
        <>
            <span className="sr-only">{title.full}</span>
            <span aria-hidden className="@container block">
                {title.variants.map((variant) => (
                    <span
                        className={VARIANT}
                        key={variant.text}
                        style={roomStyle(variant)}
                    >
                        <span className="link-line link-line-strong">
                            {variant.text}
                        </span>
                    </span>
                ))}
            </span>
        </>
    );
}
