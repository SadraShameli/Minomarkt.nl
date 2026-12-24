<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Pages\Drawing;
use App\Pages\PageBlock;
use App\Pages\PageRow;

final readonly class HomeFact
{
    public const string FIELD = 'facts';

    public const string LABEL = 'label';

    public const string DRAWING = 'drawing';

    public const string DESCRIPTION = 'description';

    private function __construct(
        public string $label,
        public ?Drawing $drawing,
        public string $description,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(?PageBlock $block): array
    {
        $facts = array_map(
            static fn (PageRow $row): self => new self($row->text(self::LABEL), Drawing::tryFrom($row->text(self::DRAWING)), $row->text(self::DESCRIPTION)),
            $block?->rows(self::FIELD) ?? [],
        );

        return array_values(array_filter($facts, static fn (self $fact): bool => $fact->label !== ''));
    }

    /**
     * @return array<string, string>
     */
    public static function drawings(): array
    {
        return [
            Drawing::Grill->value => __('Grill', 'minomarkt'),
            Drawing::Butcher->value => __('Vlees', 'minomarkt'),
            Drawing::Groceries->value => __('Boodschappen', 'minomarkt'),
            Drawing::Parcel->value => __('Pakket', 'minomarkt'),
            Drawing::Birthday->value => __('Verjaardag', 'minomarkt'),
            Drawing::Gathering->value => __('Groep mensen', 'minomarkt'),
            Drawing::Dinner->value => __('Gedekte tafel', 'minomarkt'),
        ];
    }
}
