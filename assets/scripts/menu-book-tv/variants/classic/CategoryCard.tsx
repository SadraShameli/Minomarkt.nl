import type { CSSProperties } from 'react';

import type {
    MenuProduct,
    MenuSection,
    MenuSubsection,
} from '~/scripts/menu-book-tv/types';

import { Html } from '~/scripts/menu-book-tv/components';
import { useLabels, MenuItem, MenuLabel } from '~/scripts/menu-book-tv/menu';
import { ItemName, SideSurcharge } from '~/scripts/menu-book-tv/variants/kit';

import type { ClassicConfig } from './ClassicConfig';
import type { FlowBlock } from './layout';

import { subsectionSizes } from './layout';

function ProductRow({
    columns,
    product,
    config,
    style,
}: {
    columns: readonly string[];
    product: MenuProduct;
    config: ClassicConfig;
    style?: CSSProperties;
}) {
    const labels = useLabels();
    const item = new MenuItem(product);

    return (
        <div className="mino-tv__product" style={style}>
            <div className="mino-tv__product-head">
                <h4
                    className={
                        config.uppercaseNames
                            ? 'mino-tv__product-name mino-tv__product-name--upper'
                            : 'mino-tv__product-name'
                    }
                >
                    <ItemName item={item} /> <SideSurcharge item={item} />
                </h4>
                {columns.length > 0 ? (
                    <span className="mino-tv__product-prices">
                        {columns.map((column, index) => (
                            <Html
                                className="mino-tv__product-price"
                                html={
                                    item.priceFor(column) ??
                                    (index === 0 ? item.price : '')
                                }
                                key={column}
                            />
                        ))}
                    </span>
                ) : product.price ? (
                    <Html
                        className="mino-tv__product-price"
                        html={product.price}
                    />
                ) : null}
            </div>

            {item.description !== '' && (
                <p className="mino-tv__product-meta">{item.description}</p>
            )}

            {product.toppings.length > 0 && (
                <p className="mino-tv__product-toppings">
                    {'+ '}
                    {product.toppings.map((topping, index) => (
                        <span key={index}>
                            {topping.name} <Html html={topping.price} />
                            {index < product.toppings.length - 1 ? ', ' : ''}
                        </span>
                    ))}
                </p>
            )}

            {config.showAllergens && product.allergens && (
                <p className="mino-tv__product-allergens">
                    <span className="mino-tv__allergen-label">
                        {labels.text(MenuLabel.Allergens)}:
                    </span>{' '}
                    {product.allergens}
                </p>
            )}
        </div>
    );
}

function SubsectionHeader({
    subsection,
    config,
    style,
}: {
    subsection: MenuSubsection;
    config: ClassicConfig;
    style?: CSSProperties;
}) {
    return (
        <div className="mino-tv__subsection-header" style={style}>
            {config.showImages && subsection.image && (
                <div className="mino-tv__subsection-image">
                    <img
                        alt={subsection.name}
                        loading="lazy"
                        src={subsection.image.url}
                    />
                </div>
            )}
            {subsection.name && (
                <h3 className="mino-tv__subsection-title">{subsection.name}</h3>
            )}
        </div>
    );
}

function SizesRow({
    style,
    subsection,
}: {
    style?: CSSProperties;
    subsection: MenuSubsection;
}) {
    const sizes = subsectionSizes(subsection);
    if (sizes.length === 0) {
        return null;
    }
    return (
        <div className="mino-tv__sizes" style={style}>
            {sizes.map((size) => (
                <span className="mino-tv__size-label" key={size}>
                    {size}
                </span>
            ))}
        </div>
    );
}

export function ContinuedHeader({
    style,
    subsection,
}: {
    style?: CSSProperties;
    subsection: MenuSubsection;
}) {
    const labels = useLabels();
    return (
        <div className="mino-tv__continued" style={style}>
            {subsection.name && (
                <span className="mino-tv__continued-title">
                    {subsection.name} · {labels.text(MenuLabel.Continued)}
                </span>
            )}
            <SizesRow subsection={subsection} />
        </div>
    );
}

export function BlockView({
    block,
    sections,
    config,
    style,
}: {
    block: FlowBlock;
    sections: MenuSection[];
    config: ClassicConfig;
    style?: CSSProperties;
}) {
    const section = sections[block.section];
    if (!section) {
        return null;
    }

    if (block.kind === 'category') {
        return (
            <h2 className="mino-tv__category-title" style={style}>
                {section.name}
            </h2>
        );
    }

    const subsection = section.subsections[block.sub];
    if (!subsection) {
        return null;
    }

    if (block.kind === 'subheader') {
        return (
            <SubsectionHeader
                config={config}
                style={style}
                subsection={subsection}
            />
        );
    }

    if (block.kind === 'sizes') {
        return <SizesRow style={style} subsection={subsection} />;
    }

    if (block.kind === 'continued') {
        return <ContinuedHeader style={style} subsection={subsection} />;
    }

    const product = subsection.products[block.product];
    if (!product) {
        return null;
    }

    return (
        <ProductRow
            columns={subsectionSizes(subsection)}
            product={product}
            config={config}
            style={style}
        />
    );
}
