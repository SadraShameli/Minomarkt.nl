import {
    dearerSides,
    type MenuItem,
} from '~/features/menu-designs/menu/menu-item';
import { word } from '~/features/menu-designs/words';

export function SidePrice({ item }: { readonly item: MenuItem }) {
    return dearerSides(item).map(({ label, surcharge }) => (
        <span
            className="flex-none text-[length:max(var(--kit-letter-min),calc(var(--kit-side-size,calc(23*var(--kit-unit)))*var(--kit-fit,1)))] leading-[1.2] font-medium whitespace-nowrap text-kit-quiet"
            data-slot="side-price"
            key={label}
        >
            {word('price_with', label.toLocaleLowerCase('nl'), surcharge)}
        </span>
    ));
}
