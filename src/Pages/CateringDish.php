<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\EdgeCacheTag;
use App\Helpers\PostImage;
use Timber\Image;

enum CateringDish: string
{
    case Pizza = 'mino-mix-special';
    case Platter = 'mino-mix-schotel';
    case Salad = 'mix-salade';

    private const string POST_TYPE = 'product';

    public function title(): string
    {
        return match ($this) {
            self::Pizza => __('Pizza\'s', 'minomarkt'),
            self::Platter => __('Schotels', 'minomarkt'),
            self::Salad => __('Salades', 'minomarkt'),
        };
    }

    public function amount(): string
    {
        return match ($this) {
            self::Pizza => __('Reken op een halve tot een hele pizza per volwassene, afhankelijk van wat er nog meer op tafel staat.', 'minomarkt'),
            self::Platter => __('Reken op één schotel, kapsalon of hele maaltijd per volwassene. Kinderen eten meestal ongeveer de helft.', 'minomarkt'),
            self::Salad => __('Eén salade voor drie à vier personen als bijgerecht, of één per persoon als maaltijd.', 'minomarkt'),
        };
    }

    public function photo(): ?Image
    {
        EdgeCacheTag::ProductCatalogue->tag();
        $post = get_page_by_path($this->value, OBJECT, self::POST_TYPE);

        return $post instanceof \WP_Post ? PostImage::of($post) : null;
    }
}
