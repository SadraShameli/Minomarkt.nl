<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ContactChannels;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use Timber\Image;
use Timber\Timber;

final class CateringContext
{
    private const string AMOUNTS_ARTICLE = 'catering-hoeveel-eten-per-persoon';

    /** @var list<string> */
    private const array QUESTIONS_PHOTOS = ['catering-grillbuffet', 'dsc01145'];

    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first('shop-hero');
        $occasions = $blocks->first('split-icon');
        $form = $blocks->first('form');
        $questions = $blocks->first('accordion');
        $reviews = $blocks->first('slider-quote');
        $opening = PageOpening::of($hero, $page);
        $request = PageForm::of($form);

        return [
            'opening' => $opening,
            'start' => CateringStart::of($opening, $request),
            'occasionsTitle' => $occasions?->text('title'),
            'occasions' => $occasions !== null ? PageItem::listOf($occasions) : [],
            'dishes' => CateringDish::cases(),
            'amounts' => self::amountsArticle(),
            'form' => $request,
            'steps' => $request !== null ? CateringSteps::of($request) : null,
            'phoneUrl' => ContactChannels::current()->phoneUrl,
            'questions' => PageQuestions::of($questions),
            'questionsPhoto' => self::questionsPhoto($opening->photo),
            'reviews' => PageReviews::of($reviews),
            'rest' => $blocks->except($hero, $occasions, $form, $questions, $reviews),
        ];
    }

    private static function amountsArticle(): ?PageLink
    {
        $article = get_page_by_path(self::AMOUNTS_ARTICLE, OBJECT, PostTypeKnowledgeBase::$postTypeName);

        return $article instanceof \WP_Post && $article->post_status === 'publish'
            ? new PageLink(html_entity_decode(get_the_title($article), ENT_QUOTES | ENT_HTML5), (string) get_permalink($article))
            : null;
    }

    private static function questionsPhoto(?Image $openingPhoto): ?Image
    {
        $photos = get_posts([
            'post_type' => 'attachment',
            'post_status' => 'inherit',
            'post_name__in' => self::QUESTIONS_PHOTOS,
            'orderby' => 'post_name__in',
            'post__not_in' => $openingPhoto !== null ? [$openingPhoto->ID] : [],
            'posts_per_page' => 1,
        ]);
        $photo = $photos[0] ?? null;

        return $photo instanceof \WP_Post ? Timber::get_image($photo->ID) : null;
    }
}
