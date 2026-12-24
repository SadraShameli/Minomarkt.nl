<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class DishChoice
{
    private function __construct(
        public string $label,
        public string $value,
        public string $deltaHtml,
        public bool $showsLabel,
    ) {
    }

    public static function of(string $label, string $value, float $delta = 0.0): self
    {
        return new self(
            label: $label,
            value: $value,
            deltaHtml: $delta > 0 ? '+' . wc_price($delta) : '',
            showsLabel: PlainAnswer::isGivenIn($value),
        );
    }

    public static function labelled(string $label, string $value): self
    {
        return new self($label, $value, '', true);
    }

    /**
     * @param array<array-key, mixed> $selections
     * @return list<self>
     */
    public static function listOf(array $selections): array
    {
        return array_values(array_map(
            static fn (OptionSelection $selection): self => self::of($selection->groupLabel, $selection->label, $selection->priceDelta),
            array_filter(array_map(OptionSelection::fromMeta(...), $selections)),
        ));
    }

    /**
     * @return list<self>
     */
    public static function inOrder(\WC_Order_Item_Product $item): array
    {
        $ordered = OrderedOptions::of($item)->choices();
        $choices = [];
        foreach ($item->get_formatted_meta_data('_', true) as $meta) {
            $label = wp_strip_all_tags((string) $meta->display_key);
            $value = wp_strip_all_tags((string) $meta->display_value);
            if ($label === '' || $value === '') {
                continue;
            }
            $chosen = array_values(array_filter($ordered, static fn (self $choice): bool => $choice->label === $label));
            array_push($choices, ...($chosen === [] ? [self::of($label, $value)] : $chosen));
        }

        return $choices;
    }
}
