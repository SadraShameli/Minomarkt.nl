import { MenuLabel, ProductLabelKey } from '~/scripts/menu-book-tv/menu';
import {
    ChiliIcon,
    LeafIcon,
} from '~/scripts/menu-book-tv/variants/kit/icons/icons';

export const LABEL_TEXT: Record<ProductLabelKey, MenuLabel> = {
    [ProductLabelKey.Vegetarian]: MenuLabel.Vegetarian,
    [ProductLabelKey.Spicy]: MenuLabel.Spicy,
};

export function LabelIcon({
    className,
    label,
}: {
    className: string;
    label: ProductLabelKey;
}) {
    return label === ProductLabelKey.Vegetarian ? (
        <LeafIcon className={className} />
    ) : (
        <ChiliIcon className={className} />
    );
}
