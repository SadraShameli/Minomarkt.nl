<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ContactChannels;

final class CateringContext
{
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
            'questionsPhoto' => $questions?->image(PageQuestions::PHOTO),
            'reviews' => PageReviews::of($reviews),
            'rest' => $blocks->except($hero, $occasions, $form, $questions, $reviews),
        ];
    }
}
