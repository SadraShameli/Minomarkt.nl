<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;

final class ServiceAreaDirectory
{
    /** @var list<ServiceArea>|null */
    private static ?array $areas = null;

    /** @var array<int, ServiceArea|null> */
    private static array $found = [];

    /** @var list<string>|null */
    private static ?array $townNames = null;

    /**
     * @return list<ServiceArea>
     */
    public static function all(): array
    {
        if (self::$areas !== null) {
            return self::$areas;
        }

        $shop = self::shop();
        $areas = [];
        foreach (self::posts(['orderby' => 'title', 'order' => 'ASC']) as $post) {
            $area = self::$found[$post->ID] ??= ServiceArea::fromPost($post, $shop);
            if ($area !== null) {
                $areas[] = $area;
            }
        }

        if ($shop !== null) {
            usort($areas, static fn (ServiceArea $a, ServiceArea $b): int => $a->distanceKm <=> $b->distanceKm);
        }

        return self::$areas = $areas;
    }

    public static function find(int $postId): ?ServiceArea
    {
        if (array_key_exists($postId, self::$found)) {
            return self::$found[$postId];
        }

        $post = get_post($postId);

        return self::$found[$postId] = $post instanceof \WP_Post ? ServiceArea::fromPost($post, self::shop()) : null;
    }

    /**
     * @return list<ServiceArea>
     */
    public static function ofKind(AreaKind $kind): array
    {
        return array_values(array_filter(self::all(), static fn (ServiceArea $area): bool => $area->kind === $kind));
    }

    /**
     * @return list<ServiceArea>
     */
    public static function nearest(ServiceArea $origin, int $limit): array
    {
        $others = array_values(array_filter(self::all(), static fn (ServiceArea $area): bool => $area->id !== $origin->id));
        $distances = [];
        foreach ($others as $area) {
            $distances[$area->id] = $origin->distanceTo($area);
        }
        usort($others, static fn (ServiceArea $a, ServiceArea $b): int => $distances[$a->id] <=> $distances[$b->id]);

        return array_slice($others, 0, $limit);
    }

    /**
     * @return list<string>
     */
    public static function townNames(): array
    {
        if (self::$townNames !== null) {
            return self::$townNames;
        }

        $posts = self::posts([
            'orderby' => 'menu_order title',
            'order' => 'ASC',
            'meta_query' => [[
                'key' => AreaField::Kind->value,
                'value' => AreaKind::Town->value,
            ]],
        ]);

        return self::$townNames = array_map(static fn (\WP_Post $post): string => html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5), $posts);
    }

    private static function shop(): ?Coordinates
    {
        $shop = OptionsRepository::instance()->restaurant()->coordinates();
        if ($shop === null) {
            error_log('[Mino ServiceArea] Restaurant coordinates are not configured; distances are unavailable');
        }

        return $shop;
    }

    /**
     * @param array<string, mixed> $args
     * @return list<\WP_Post>
     */
    private static function posts(array $args): array
    {
        $posts = get_posts([
            'post_type' => PostTypeServiceArea::$postTypeName,
            'post_status' => 'publish',
            'posts_per_page' => -1,
            'no_found_rows' => true,
        ] + $args);

        return array_values(array_filter($posts, static fn (mixed $post): bool => $post instanceof \WP_Post));
    }
}
