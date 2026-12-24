<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Pages\BundleList;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use Timber\Image;

final class BundleArchiveContext
{
    private const string OPENING_BUNDLE = 'gezinspakket';

    /**
     * @return array{opening: array{title: string, text: string, photo: Image|null, actions: list<never>}, packages: BundleList}
     */
    public static function build(): array
    {
        EdgeCacheTag::Bundles->tag();

        return [
            'opening' => [
                'title' => BundleHub::documentTitle(),
                'text' => BundleHub::intro(),
                'photo' => self::photo(),
                'actions' => [],
            ],
            'packages' => BundleList::requested(),
        ];
    }

    private static function photo(): ?Image
    {
        $chosenId = OptionsRepository::instance()->bundleHub()->bundleId();
        $chosen = $chosenId > 0 ? Bundle::find($chosenId)?->squareImage() : null;
        if ($chosen !== null) {
            return $chosen;
        }

        $bundle = get_page_by_path(self::OPENING_BUNDLE, OBJECT, Bundle::POST_TYPE);

        return $bundle instanceof \WP_Post && $bundle->post_status === PostStatus::Publish->value ? Bundle::fromPost($bundle)->squareImage() : null;
    }
}
