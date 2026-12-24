<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

final readonly class CateringAmount
{
    public const string DISH = 'dish';

    public const string TITLE = 'title';

    public const string TEXT = 'text';

    private function __construct(
        public string $title,
        public string $text,
        public Image $photo,
    ) {
    }

    /**
     * @param list<PageRow> $rows
     * @return list<self>
     */
    public static function listOf(array $rows): array
    {
        $photos = DishPhoto::chosen(array_map(static fn (PageRow $row): string => $row->text(self::DISH), $rows));

        return array_values(array_filter(array_map(static function (PageRow $row) use ($photos): ?self {
            $photo = $photos[(int) $row->text(self::DISH)] ?? null;

            return $photo !== null ? new self($row->text(self::TITLE), $row->text(self::TEXT), $photo) : null;
        }, $rows)));
    }
}
