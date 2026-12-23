<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\RateLimit\RateLimitScope;
use App\Forms\FormControl;
use App\Forms\FormField;
use App\Forms\FormOutcome;
use App\Forms\FormRequest;
use App\Forms\SiteForm;
use App\Helpers\HtmlText;

final class SiteFormSubmitter
{
    private const string LOG_FORMAT = '[Mino Forms] form=%d error=%s';

    public function submit(FormRequest $request, SiteForm $form): FormOutcome
    {
        if ($request->isTrapped) {
            add_filter('gform_entry_is_spam', '__return_true');
        }

        $result = \GFAPI::submit_form($form->id, $this->input($request, $form));
        if (!is_array($result)) {
            error_log(sprintf(self::LOG_FORMAT, $form->id, $result->get_error_code()));

            return FormOutcome::rejected(__('Versturen is niet gelukt. Probeer het opnieuw of bel ons.', 'minomarkt'));
        }

        return empty($result['is_valid']) ? $this->rejected($result, $request, $form) : FormOutcome::sent(
            HtmlText::plain((string) ($result['confirmation_message'] ?? '')),
            (string) ($result['confirmation_redirect'] ?? ''),
        );
    }

    /**
     * @param array<string, mixed> $result
     */
    private function rejected(array $result, FormRequest $request, SiteForm $form): FormOutcome
    {
        if (is_array($result['form'] ?? null) && !empty($result['form'][GravityForms::FLOOD_FLAG])) {
            return FormOutcome::rejected(RateLimitScope::GravityFormFlood->message());
        }

        $messages = is_array($result['validation_messages'] ?? null) ? $result['validation_messages'] : [];
        $errors = [];
        foreach ($form->fields as $field) {
            $message = $messages[$field->id] ?? null;
            if (is_string($message)) {
                $errors[$field->id] = $this->message($field, $request->values[$field->id] ?? '', $message);
            }
        }

        return FormOutcome::rejected(
            $errors === [] ? __('Versturen is niet gelukt. Probeer het opnieuw of bel ons.', 'minomarkt') : '',
            $errors,
        );
    }

    private function message(FormField $field, string $value, string $message): string
    {
        return match (true) {
            $value === '' => $field->requiredMessage(),
            $field->invalidMessage() !== '' => $field->invalidMessage(),
            default => HtmlText::plain($message),
        };
    }

    /**
     * @return array<string, string|array<int, string>>
     */
    private function input(FormRequest $request, SiteForm $form): array
    {
        $input = [];
        foreach ($form->fields as $field) {
            $name = 'input_' . $field->id;
            $value = $request->values[$field->id] ?? '';
            if ($field->control === FormControl::Consent) {
                $input[$name . '_1'] = $value;
                $input[$name . '_2'] = $field->consentHtml;
                $input[$name . '_3'] = (string) \GFFormsModel::get_latest_form_revisions_id($form->id);
            } else {
                $input[$name] = $field->control === FormControl::Time ? array_pad(explode(':', $value, 2), 2, '') : $value;
            }
        }

        return wp_slash($input);
    }
}
