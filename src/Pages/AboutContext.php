<?php

declare(strict_types=1);

namespace App\Pages;

final class AboutContext
{
    private const int COLLAGE_PHOTOS = 3;

    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first('shop-hero');
        $offer = $blocks->first('split-icon');
        $gallery = $blocks->first('photo-gallery');
        $reviews = $blocks->first('slider-quote');
        $questions = $blocks->first('accordion');
        $map = $blocks->first('google-map');
        $photos = PageGallery::of($gallery);

        return [
            'opening' => PageOpening::of($hero, $page),
            'offerTitle' => $offer?->text('title'),
            'offer' => $offer !== null ? PageItem::listOf($offer) : [],
            'gallery' => $photos,
            'showsCollage' => count($photos->photos ?? []) === self::COLLAGE_PHOTOS,
            'reviews' => PageReviews::of($reviews),
            'questions' => PageQuestions::of($questions),
            'visit' => $map !== null ? PageVisit::of($map) : null,
            'rest' => $blocks->except($hero, $offer, $gallery, $reviews, $questions, $map),
        ];
    }
}
