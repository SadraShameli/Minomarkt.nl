<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Config\OptionsRepository;
use App\Pages\BundleList;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use Timber\Image;

final class BundleArchiveContext
{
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

        return $chosenId > 0 ? Bundle::find($chosenId)?->squareImage() : null;
    }
}
