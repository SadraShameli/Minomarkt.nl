<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ContactDetails;
use App\Helpers\OpeningService;
use App\Helpers\OpeningStatus;
use App\Photos\LibraryPhoto;
use App\Photos\ThemePhoto;

final class ContactContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first('shop-hero');
        $company = $blocks->first('company-details');
        $map = $blocks->first('google-map');
        $form = $blocks->first('form');
        $questions = $blocks->first('accordion');
        $opening = PageOpening::of($hero, $page);

        return [
            'opening' => $opening,
            'options' => ContactOption::listOf($opening->actions),
            'actions' => ContactOption::otherActions($opening->actions),
            'pickupStatus' => OpeningStatus::build(),
            'shopStatus' => OpeningStatus::build(OpeningService::Shop),
            'optionsTitle' => $company?->text('title') ?? '',
            'details' => $company !== null ? [...ContactDetails::build(), ...ContactDetails::company()] : [],
            'aboutAction' => $company !== null ? PageAction::fromFields($company) : null,
            'visit' => $map !== null ? PageVisit::of($map) : null,
            'form' => PageForm::of($form),
            'questions' => PageQuestions::of($questions),
            'questionsPhoto' => LibraryPhoto::of($questions?->image(PageQuestions::PHOTO)) ?? ThemePhoto::Front,
            'rest' => $blocks->except($hero, $company, $map, $form, $questions),
        ];
    }
}
