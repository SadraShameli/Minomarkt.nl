<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Config\OptionsRepository;
use App\Forms\FormControl;
use App\Forms\FormField;
use App\Forms\SiteForm;
use App\Forms\SubmittedForm;
use App\Helpers\HtmlText;

final class SiteFormReader
{
    private const int FULL_WIDTH = 12;

    public static function find(int $formId): ?SiteForm
    {
        $form = self::source($formId);
        if ($form === null) {
            return null;
        }

        $fields = [];
        foreach (is_array($form['fields'] ?? null) ? $form['fields'] : [] as $source) {
            $field = $source instanceof \GF_Field ? self::field($formId, $source) : null;
            if ($field !== null) {
                $fields[] = $field;
            }
        }

        $button = is_array($form['button'] ?? null) ? (string) ($form['button']['text'] ?? '') : '';

        return new SiteForm(
            id: $formId,
            fields: $fields,
            button: $button !== '' ? $button : __('Versturen', 'minomarkt'),
            isInline: $formId === OptionsRepository::instance()->footer()->newsletterFormId(),
            outcome: SubmittedForm::outcome($formId),
        );
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function source(int $formId): ?array
    {
        $form = ActiveForm::id($formId) !== null ? \GFAPI::get_form($formId) : false;

        return is_array($form) ? new PrivacyPolicyMergeTag()->replaceInForm($form) : null;
    }

    private static function field(int $formId, \GF_Field $source): ?FormField
    {
        $control = FormControl::tryFrom((string) $source->type);
        if ($control === null || $source->is_administrative()) {
            return null;
        }

        $id = (int) $source->id;
        $dateFormat = $control === FormControl::Date ? FormDateFormat::tryFrom((string) $source->dateFormat) ?? FormDateFormat::MonthDaySlash : null;
        $autocomplete = (string) $source->autocompleteAttribute;

        return new FormField(
            id: $id,
            elementId: sprintf('mino-form-%d-%d', $formId, $id),
            control: $control,
            label: HtmlText::plain((string) $source->label),
            isRequired: (bool) $source->isRequired,
            isWide: in_array((int) $source->layoutGridColumnSpan, [0, self::FULL_WIDTH], true),
            placeholder: (string) $source->placeholder ?: $dateFormat?->placeholder() ?? '',
            hint: $control === FormControl::Consent ? '' : HtmlText::plain((string) $source->description),
            autocomplete: $autocomplete !== '' ? $autocomplete : $control->autocomplete(),
            minimum: (string) $source->rangeMin,
            maximum: (string) $source->rangeMax,
            dateFormat: $dateFormat,
            choices: $control === FormControl::Time ? CateringRequestTimingValidation::times() : self::choices($source),
            consentHtml: $control === FormControl::Consent ? wp_kses_post((string) $source->checkboxLabel) : '',
            value: SubmittedForm::value($formId, $id),
            error: SubmittedForm::outcome($formId)->errors[$id] ?? '',
        );
    }

    /**
     * @return array<string, string>
     */
    private static function choices(\GF_Field $source): array
    {
        $choices = [];
        foreach (is_array($source->choices) ? $source->choices : [] as $choice) {
            if (is_array($choice) && is_scalar($choice['value'] ?? null)) {
                $choices[(string) $choice['value']] = (string) ($choice['text'] ?? $choice['value']);
            }
        }

        return $choices;
    }
}
