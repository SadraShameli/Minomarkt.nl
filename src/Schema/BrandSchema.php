<?php

declare(strict_types=1);

namespace App\Schema;

final class BrandSchema
{
    /**
     * @return array{'@type': string, name: string}
     */
    public static function named(string $name): array
    {
        return [
            '@type' => 'Brand',
            'name' => html_entity_decode($name, ENT_QUOTES | ENT_HTML5),
        ];
    }

    /**
     * @return array{'@type': string, name: string}
     */
    public static function site(): array
    {
        return self::named((string) get_bloginfo('name'));
    }
}
