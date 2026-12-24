<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class DishChoice
{
    public string $value;

    public bool $showsLabel;

    /**
     * @param non-empty-list<ChosenValue> $values
     */
    private function __construct(public string $label, public array $values, bool $needsLabel = false)
    {
        $this->value = implode(', ', array_column($values, 'value'));
        $this->showsLabel = $needsLabel || array_any($values, static fn (ChosenValue $chosen): bool => $chosen->isPlain);
    }

    public static function of(string $label, string $value): self
    {
        return new self($label, [new ChosenValue($value)]);
    }

    public static function labelled(string $label, string $value): self
    {
        return new self($label, [new ChosenValue($value)], true);
    }

    /**
     * @param array<array-key, mixed> $selections
     * @return list<self>
     */
    public static function listOf(array $selections): array
    {
        $values = [];
        foreach (array_filter(array_map(OptionSelection::fromMeta(...), $selections)) as $selection) {
            $values[$selection->groupLabel][] = new ChosenValue($selection->label, $selection->priceDelta);
        }

        return array_map(static fn (int|string $label): self => new self((string) $label, $values[$label]), array_keys($values));
    }

    /**
     * @return list<self>
     */
    public static function inOrder(\WC_Order_Item_Product $item): array
    {
        $ordered = OrderedOptions::of($item)->choices();
        $choices = [];
        foreach ($item->get_formatted_meta_data('_', true) as $meta) {
            $label = self::plain((string) $meta->display_key);
            $value = self::plain((string) $meta->display_value);
            if ($label !== '' && $value !== '') {
                $shown = self::of($label, $value);
                $choices[] = array_find(
                    $ordered,
                    static fn (self $choice): bool => $choice->label === $label && mb_strtolower($choice->value) === mb_strtolower($shown->value),
                ) ?? $shown;
            }
        }

        return $choices;
    }

    private static function plain(string $html): string
    {
        return trim(html_entity_decode(wp_strip_all_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }
}
