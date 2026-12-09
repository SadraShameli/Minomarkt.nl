<?php

declare(strict_types=1);

namespace App\Search;

final class SearchablePostTypes
{
    private const array EXCLUDED = ['attachment'];

    /**
     * @return list<string>
     */
    public static function all(): array
    {
        $postTypes = get_post_types(['public' => true, 'exclude_from_search' => false]);

        return array_values(array_diff($postTypes, self::EXCLUDED));
    }
}
