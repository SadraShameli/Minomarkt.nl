<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

enum TermField: string
{
    case Name = 'name';
    case Description = 'description';

    public function of(\WP_Term $term): string
    {
        return match ($this) {
            self::Name => $term->name,
            self::Description => $term->description,
        };
    }
}
