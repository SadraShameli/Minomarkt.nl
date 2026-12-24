<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\ContactChannels;
use Timber\Image;
use Timber\Timber;

final class CateringContext
{
    private const string QUESTIONS_PHOTO = 'dsc01145';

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
            'amounts' => CateringAmounts::of($form),
            'form' => $request,
            'steps' => $request !== null ? CateringSteps::of($request) : null,
            'phoneUrl' => ContactChannels::current()->phoneUrl,
            'questions' => PageQuestions::of($questions),
            'questionsPhoto' => $questions?->image(PageQuestions::PHOTO) ?? self::usualQuestionsPhoto(),
            'reviews' => PageReviews::of($reviews),
            'rest' => $blocks->except($hero, $occasions, $form, $questions, $reviews),
        ];
    }

    public static function usualQuestionsPhoto(): ?Image
    {
        $photos = get_posts([
            'post_type' => PostType::Attachment->value,
            'post_status' => PostStatus::Inherit->value,
            'name' => self::QUESTIONS_PHOTO,
            'posts_per_page' => 1,
        ]);
        $photo = $photos[0] ?? null;

        return $photo instanceof \WP_Post ? Timber::get_image($photo->ID) : null;
    }
}
