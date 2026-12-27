import { Badge, Button, Container, Heading, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { GoogleDiet, SPICY } from '../../../workflows/google/menu-labels.ts';
import { askShop } from '../access/ask-shop.ts';

const MENU = '/admin/shop/google/menu';
const MENU_KEY = ['shop', 'google', 'menu'] as const;
const CENTS_IN_EURO = 100;
const NANOS_PER_CENT = 10_000_000;

const Labels = z.tuple([
    z.object({ description: z.string(), displayName: z.string() }),
]);

const Option = z.object({
    attributes: z.object({
        dietaryRestriction: z.array(z.enum(GoogleDiet)),
        price: z.object({ nanos: z.int(), units: z.string() }),
        spiciness: z.literal(SPICY).optional(),
    }),
    labels: Labels,
});

const Item = Option.extend({ options: z.array(Option).default([]) });

const Section = z.object({ items: z.array(Item), labels: Labels });

const Preview = z.object({
    menu: z.object({ sections: z.array(Section) }).nullable(),
    text: z.string(),
});

type Item = z.infer<typeof Item>;
type Option = z.infer<typeof Option>;
type Preview = z.infer<typeof Preview>;
type Section = z.infer<typeof Section>;

async function readPreview(): Promise<Preview> {
    const asked = await askShop(MENU);
    if (!asked.isDone) {
        throw new Error('The preview of the Google menu cannot be read');
    }
    return Preview.parse(asked.answer);
}

function priceText({ attributes: { price } }: Option): string {
    return amountText(
        Number(price.units) * CENTS_IN_EURO + price.nanos / NANOS_PER_CENT,
    );
}

function countChoices(sections: readonly Section[]): number {
    return sections
        .flatMap(({ items }) => items)
        .reduce(
            (sum, { options }) =>
                sum + (options.length === 0 ? 0 : options.length + 1),
            0,
        );
}

function PriceLine({ option }: { readonly option: Option }) {
    return (
        <div className="flex items-baseline justify-between gap-x-4">
            <Text size="small">{option.labels[0].displayName}</Text>
            <Text className="shrink-0" size="small">
                {priceText(option)}
            </Text>
        </div>
    );
}

function DishRow({ item }: { readonly item: Item }) {
    const { t } = useTranslation('google');
    const {
        attributes: { dietaryRestriction, spiciness },
        labels: [{ description }],
        options,
    } = item;
    const marks = [
        ...dietaryRestriction.map((diet) => t(`diets.${diet}`)),
        ...(spiciness === undefined ? [] : [t('menu.spicy')]),
    ];
    return (
        <li className="flex flex-col gap-y-1 px-6 py-3">
            <PriceLine option={item} />
            {options.map((option) => (
                <PriceLine
                    key={option.labels[0].displayName}
                    option={option}
                />
            ))}
            {description !== '' && (
                <Text className="text-ui-fg-subtle" size="small">
                    {description}
                </Text>
            )}
            {marks.length > 0 && (
                <div className="flex flex-wrap gap-1">
                    {marks.map((mark) => (
                        <Badge key={mark} size="2xsmall">
                            {mark}
                        </Badge>
                    ))}
                </div>
            )}
        </li>
    );
}

function MenuSection({ section }: { readonly section: Section }) {
    const { t } = useTranslation('google');
    const {
        items,
        labels: [{ description, displayName }],
    } = section;
    return (
        <section aria-label={displayName}>
            <div className="bg-ui-bg-subtle px-6 py-3">
                <div className="flex items-baseline justify-between gap-x-4">
                    <Heading level="h3">{displayName}</Heading>
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('menu.dishes', { count: items.length })}
                    </Text>
                </div>
                {description !== '' && (
                    <Text className="text-ui-fg-subtle" size="small">
                        {description}
                    </Text>
                )}
            </div>
            <ul className="divide-y">
                {items.map((item, index) => (
                    <DishRow
                        item={item}
                        key={`${index}-${item.labels[0].displayName}`}
                    />
                ))}
            </ul>
        </section>
    );
}

function Summary({ preview: { menu, text } }: { readonly preview: Preview }) {
    const { t } = useTranslation('google');
    const choices = countChoices(menu?.sections ?? []);
    return (
        <div className="px-6 py-4" role="status">
            <Text size="small">{text}</Text>
            {menu && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t('menu.choices', { count: choices })}
                </Text>
            )}
        </div>
    );
}

export function GoogleMenuPreview() {
    const [isAsked, setIsAsked] = useState(false);
    const { t } = useTranslation('google');
    const {
        data: preview,
        isError,
        isFetching,
        refetch,
    } = useQuery({
        enabled: isAsked,
        gcTime: 0,
        queryFn: readPreview,
        queryKey: MENU_KEY,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });

    function show(): void {
        if (isAsked) {
            void refetch();
        }
        setIsAsked(true);
    }

    return (
        <Container className="divide-y p-0">
            <div className="flex items-center justify-between gap-x-4 px-6 py-4">
                <div>
                    <Heading level="h2">{t('menu.title')}</Heading>
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('menu.use')}
                    </Text>
                </div>
                <Button
                    className="shrink-0"
                    isLoading={isFetching}
                    onClick={show}
                    type="button"
                    variant="secondary"
                >
                    {isAsked ? t('menu.again') : t('menu.show')}
                </Button>
            </div>
            {isError && (
                <Text className="px-6 py-4" role="status" size="small">
                    {t('menu.failed')}
                </Text>
            )}
            {!isError && preview && <Summary preview={preview} />}
            {!isError &&
                preview?.menu?.sections.map((section, index) => (
                    <MenuSection
                        key={`${index}-${section.labels[0].displayName}`}
                        section={section}
                    />
                ))}
        </Container>
    );
}
