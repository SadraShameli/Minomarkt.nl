<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;

final readonly class ServiceArea
{
    /**
     * @param list<int> $productIds
     */
    public function __construct(
        public int $id,
        public string $name,
        public string $slug,
        public string $url,
        public AreaKind $kind,
        public string $municipality,
        public Coordinates $coordinates,
        public ?float $distanceKm,
        public ?CompassDirection $shopDirection,
        public ?int $residents,
        public ?int $residentsYear,
        public string $intro,
        public array $productIds,
        public int $imageId,
    ) {
    }

    public static function fromPost(\WP_Post $post, ?Coordinates $shop): ?self
    {
        if ($post->post_type !== PostTypeServiceArea::$postTypeName) {
            return null;
        }

        $coordinates = Coordinates::tryFrom(get_field(AreaField::Latitude->value, $post->ID), get_field(AreaField::Longitude->value, $post->ID));
        $url = get_permalink($post);
        if ($coordinates === null || !is_string($url)) {
            error_log(sprintf('[Mino ServiceArea] Skipping area %d: missing coordinates or permalink', $post->ID));

            return null;
        }

        $kindValue = self::text($post, AreaField::Kind);
        $kind = AreaKind::tryFrom($kindValue);
        if ($kind === null) {
            error_log(sprintf('[Mino ServiceArea] Area %d has unknown kind "%s", treating it as %s', $post->ID, $kindValue, AreaKind::Town->value));
            $kind = AreaKind::Town;
        }

        $thumbnail = get_post_thumbnail_id($post);

        return new self(
            id: $post->ID,
            name: html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5),
            slug: $post->post_name,
            url: $url,
            kind: $kind,
            municipality: self::text($post, AreaField::Municipality),
            coordinates: $coordinates,
            distanceKm: $shop === null ? null : $coordinates->distanceKm($shop),
            shopDirection: $shop === null ? null : $coordinates->directionTo($shop),
            residents: self::positiveInt($post, AreaField::Residents),
            residentsYear: self::positiveInt($post, AreaField::ResidentsYear),
            intro: self::text($post, AreaField::Intro),
            productIds: self::productIds($post),
            imageId: is_int($thumbnail) ? $thumbnail : 0,
        );
    }

    public function distanceTo(self $other): float
    {
        return $this->coordinates->distanceKm($other->coordinates);
    }

    public function locality(): string
    {
        return $this->kind === AreaKind::District ? $this->municipality : $this->name;
    }

    private static function text(\WP_Post $post, AreaField $field): string
    {
        $value = get_field($field->value, $post->ID);

        return is_string($value) ? trim($value) : '';
    }

    private static function positiveInt(\WP_Post $post, AreaField $field): ?int
    {
        $value = get_field($field->value, $post->ID);

        return is_numeric($value) && (int) $value > 0 ? (int) $value : null;
    }

    /**
     * @return list<int>
     */
    private static function productIds(\WP_Post $post): array
    {
        $value = get_field(AreaField::Products->value, $post->ID);
        if (!is_array($value)) {
            return [];
        }

        $ids = [];
        foreach ($value as $id) {
            if (is_numeric($id) && (int) $id > 0) {
                $ids[] = (int) $id;
            }
        }

        return $ids;
    }
}
