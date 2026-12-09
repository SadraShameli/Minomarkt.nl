<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Admin\Screen\Button;
use App\Admin\Screen\ButtonRow;
use App\Admin\Screen\DeliveryOptions;
use App\Admin\Screen\FormsScreen;
use App\Admin\Screen\Icon;
use App\Admin\Screen\Notify;
use App\Admin\Screen\PlainText;
use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenLine;
use App\Admin\Screen\ScreenRoute;
use App\Admin\Screen\ScreenSection;
use App\Admin\Screen\TextSpan;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final readonly class FormSubmissionScreen
{
    private const MAX_LABEL_CHARS = 120;

    private const MAX_VALUE_CHARS = 700;

    public function build(FormSubmission $submission): Screen
    {
        $lines = array_map(self::line(...), $submission->fields);

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf('%s · %s', PlainText::truncate($submission->formTitle, self::MAX_LABEL_CHARS), sprintf(__('inzending #%d', 'minomarkt'), $submission->entryId)),
            sections: [
                new ScreenSection(null, [ScreenLine::text(sprintf(__('Ingediend op %s', 'minomarkt'), PlainText::dateTime($submission->submittedAt)), Icon::Time)]),
                new ScreenSection(__('Antwoorden', 'minomarkt'), $lines !== []
                    ? $lines
                    : [ScreenLine::text(__('Er staan geen antwoorden in deze inzending.', 'minomarkt'))]),
            ],
            rows: [new ButtonRow([
                Button::navigate(__('Bekijk inzending', 'minomarkt'), ScreenRoute::Forms, FormsScreen::entryArgument($submission->entryId)),
                Button::url(Icon::Link->label(__('Open in wp-admin', 'minomarkt')), $submission->entryAdminUrl()),
            ])],
            delivery: new DeliveryOptions(Notify::Silent, true, ChatTopic::Forms),
            icon: Icon::Form,
        );
    }

    private static function line(FormSubmissionField $field): ScreenLine
    {
        $value = $field->displayValue();
        $clipped = PlainText::truncate($value, self::MAX_VALUE_CHARS);
        $spans = [
            TextSpan::bold(PlainText::truncate($field->label, self::MAX_LABEL_CHARS) . ':'),
            new TextSpan(($field->kind === FormFieldKind::Paragraph ? "\n" : ' ') . $clipped),
        ];

        if ($clipped !== $value) {
            $spans[] = TextSpan::italic("\n" . __('Lees het volledige antwoord in wp-admin.', 'minomarkt'));
        }

        return new ScreenLine($spans);
    }
}
