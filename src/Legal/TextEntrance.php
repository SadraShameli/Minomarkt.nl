<?php

declare(strict_types=1);

namespace App\Legal;

enum TextEntrance: string
{
    case Fold = 'fold';
    case Heading = 'heading';
    case Item = 'item';
    case Text = 'text';
    case Topic = 'topic';

    public static function forTag(string $tag): ?self
    {
        return match ($tag) {
            'DETAILS' => self::Fold,
            'H2' => self::Heading,
            'H3' => self::Topic,
            'LI' => self::Item,
            'P' => self::Text,
            default => null,
        };
    }
}
