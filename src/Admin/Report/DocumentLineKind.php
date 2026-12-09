<?php

declare(strict_types=1);

namespace App\Admin\Report;

enum DocumentLineKind
{
    case Text;
    case Heading;
    case Columns;
    case Item;
    case Detail;
    case Total;

    public function emphasized(): bool
    {
        return match ($this) {
            self::Heading, self::Columns, self::Item, self::Total => true,
            self::Text, self::Detail => false,
        };
    }

    public function keepsNextLine(): bool
    {
        return $this === self::Heading || $this === self::Columns;
    }
}
