<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\FooterContext;

final class StoreContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first('shop-hero');
        $departments = $blocks->first('split-icon');
        $gallery = $blocks->first('photo-gallery');
        $map = $blocks->first('google-map');

        return [
            'opening' => PageOpening::of($hero, $page),
            'departmentsTitle' => $departments?->text('title'),
            'departments' => $departments !== null ? StoreDepartment::listOf($departments, FooterContext::build()['partners']) : [],
            'gallery' => PageGallery::of($gallery),
            'visit' => $map !== null ? PageVisit::of($map) : null,
            'rest' => $blocks->except($hero, $departments, $gallery, $map),
        ];
    }
}
