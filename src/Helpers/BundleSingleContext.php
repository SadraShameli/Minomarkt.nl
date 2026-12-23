<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Pages\PageLink;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\PostTypes\PostTypeBundle;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleContents;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Bundle\BundleWindow;
use Timber\Image;
use Timber\Timber;

final class BundleSingleContext
{
    private const int MOST_IN_ROW = 6;

    /**
     * @return array<string, mixed>
     */
    public static function build(Bundle $bundle): array
    {
        $detail = BundleContext::build($bundle);

        return [
            'bundle' => $detail,
            'photo' => self::photo($bundle),
            'contents' => BundleContents::drawings($bundle),
            'configuration' => $detail['requiresConfiguration'] && $detail['isAvailable'] ? (new BundleWindow($bundle))->context() : null,
            'facts' => self::facts(),
            'steps' => PickupSteps::all(),
            'more' => self::more($bundle),
            'overview' => new PageLink(__('Bekijk alle pakketten', 'minomarkt'), BundleHub::url()),
        ];
    }

    private static function photo(Bundle $bundle): ?Image
    {
        $square = (int) get_field(PostTypeBundle::SQUARE_IMAGE, $bundle->id);
        $imageId = $square > 0 ? $square : (int) $bundle->imageId;

        return $imageId > 0 ? Timber::get_image($imageId) : null;
    }

    /**
     * @return list<IconFact>
     */
    private static function facts(): array
    {
        return [
            new IconFact(SvgIcon::Clock, __('Jij kiest het afhaalmoment', 'minomarkt'), __('Warm en vers klaar op het tijdstip dat jou uitkomt.', 'minomarkt')),
            new IconFact(SvgIcon::Check, __('100% halal', 'minomarkt'), __('Al ons vlees is halal en wordt elke dag vers bereid.', 'minomarkt')),
            new IconFact(SvgIcon::MapPin, sprintf(__('Afhalen in %s', 'minomarkt'), ShopFacts::locality()), ShopFacts::address()),
        ];
    }

    /**
     * @return list<BundleCard>
     */
    private static function more(Bundle $current): array
    {
        $others = array_filter(Bundle::published(), static fn (Bundle $bundle): bool => $bundle->id !== $current->id);

        return BundleCard::inRow(array_slice(array_values($others), 0, self::MOST_IN_ROW));
    }
}
