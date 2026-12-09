<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;

final class PrivacyPolicyMergeTag implements Bootable
{
    public const TOKEN = '{privacy_policy_link}';

    private const FALLBACK_SLUG = 'privacybeleid';

    private const LINK_TEXT = 'privacyverklaring';

    public function boot(): void
    {
        if (!class_exists(\GFAPI::class)) {
            return;
        }

        add_filter('gform_pre_render', [$this, 'replaceInForm']);
        add_filter('gform_pre_validation', [$this, 'replaceInForm']);
        add_filter('gform_pre_submission_filter', [$this, 'replaceInForm']);
        add_filter('gform_admin_pre_render', [$this, 'replaceInForm']);
    }

    /**
     * @param array<string, mixed> $form
     * @return array<string, mixed>
     */
    public function replaceInForm(array $form): array
    {
        $fields = $form['fields'] ?? null;
        if (!is_array($fields)) {
            return $form;
        }

        $link = $this->link();

        foreach ($fields as $field) {
            if (!$field instanceof \GF_Field) {
                continue;
            }

            if (isset($field->label) && is_string($field->label)) {
                $field->label = str_replace(self::TOKEN, $link, $field->label);
            }

            if (isset($field->checkboxLabel) && is_string($field->checkboxLabel)) {
                $field->checkboxLabel = str_replace(self::TOKEN, $link, $field->checkboxLabel);
            }

            if (isset($field->description) && is_string($field->description)) {
                $field->description = str_replace(self::TOKEN, $link, $field->description);
            }
        }

        return $form;
    }

    private function link(): string
    {
        $url = $this->url();

        return $url === ''
            ? self::LINK_TEXT
            : sprintf('<a href="%s" target="_blank" rel="noopener">%s</a>', esc_url($url), self::LINK_TEXT);
    }

    private function url(): string
    {
        $url = get_privacy_policy_url();
        if ($url !== '') {
            return $url;
        }

        $page = get_page_by_path(self::FALLBACK_SLUG);

        return $page instanceof \WP_Post ? (string) get_permalink($page) : '';
    }
}
