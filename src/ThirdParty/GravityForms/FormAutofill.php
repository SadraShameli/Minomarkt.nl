<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;

final class FormAutofill implements Bootable
{
    private const array TOKENS = ['email' => 'email', 'phone' => 'tel'];
    private const array TRAP_LABELS = ['Comments', 'Website'];
    private const string TRAP_TYPE = 'honeypot';
    private const string TRAP_AUTOCOMPLETE = "autocomplete='new-password'";
    private const string TRAP_IGNORED = 'autocomplete="off" tabindex="-1" data-1p-ignore data-bwignore="true" data-lpignore="true" data-form-type="other"';

    public function boot(): void
    {
        add_filter('gform_pre_render', [$this, 'nameFields']);
        add_filter('gform_honeypot_labels_pre_render', static fn (): array => self::TRAP_LABELS);
        add_filter('gform_field_content', [$this, 'hideTrap'], 10, 2);
    }

    /**
     * @param array<string, mixed>|false $form
     * @return array<string, mixed>|false
     */
    public function nameFields(array|false $form): array|false
    {
        $fields = $form['fields'] ?? null;
        if (!is_array($fields)) {
            return $form;
        }

        foreach ($fields as $field) {
            $token = $field instanceof \GF_Field ? self::TOKENS[$field->type] ?? '' : '';
            if ($token !== '' && !$field->enableAutocomplete) {
                $field->enableAutocomplete = true;
                $field->autocompleteAttribute = $token;
            }
        }

        return $form;
    }

    public function hideTrap(string $content, \GF_Field $field): string
    {
        return $field->type === self::TRAP_TYPE
            ? str_replace(self::TRAP_AUTOCOMPLETE, self::TRAP_IGNORED, $content)
            : $content;
    }
}
