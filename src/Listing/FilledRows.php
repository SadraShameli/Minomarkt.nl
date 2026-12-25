<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class FilledRows
{
    private const int IN_ROW = 4;

    /**
     * @param list<\WP_Post> $early
     * @param list<\WP_Post> $late
     */
    private function __construct(
        public array $early,
        private array $late,
    ) {
    }

    /**
     * @param list<\WP_Post> $found
     * @param ListSlice<\WP_Post> $slice
     */
    public static function of(array $found, ListSlice $slice, int $perPage): self
    {
        $start = ($slice->page - 1) * $perPage;
        $before = $start % self::IN_ROW;
        $after = ($start + $perPage) % self::IN_ROW;

        return new self(
            array_slice($found, $start - $before, $before),
            $slice->page < $slice->pages ? array_slice($slice->items, $perPage - $after) : [],
        );
    }

    public function classOf(int $productId): string
    {
        return match (true) {
            self::holds($this->early, $productId) => 'mino-dish-tiles__early',
            self::holds($this->late, $productId) => 'mino-dish-tiles__late',
            default => '',
        };
    }

    /**
     * @param list<\WP_Post> $posts
     */
    private static function holds(array $posts, int $productId): bool
    {
        return array_any($posts, static fn (\WP_Post $post): bool => $post->ID === $productId);
    }
}
