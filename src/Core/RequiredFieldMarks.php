<?php

declare(strict_types=1);

namespace App\Core;

final class RequiredFieldMarks implements Bootable
{
    private const string MARK = '~(?:&nbsp;|\s)*<(span|abbr)\b[^>]*\bclass=(["\'])(?:gfield_)?required\b[^"\']*\2[^>]*>(?:\s*<span\b[^>]*>[^<]*</span>\s*|[^<]*)</\1>~';
    private const string LABEL_END = '~(<(label|legend)\b[^>]*\bgfield_label\b[^>]*>.*?)(</\2>)~s';
    private const array FIELDS_WITHOUT_ANSWER = ['captcha', 'hidden', 'honeypot', 'html', 'page', 'section'];

    public function boot(): void
    {
        add_filter('gform_pre_render', [$this, 'withoutLegend']);
        add_filter('gform_field_content', [$this, 'formField'], 10, 2);
        add_filter('woocommerce_form_field', [$this, 'withoutMark']);
    }

    /**
     * @param array<string, mixed>|false $form
     * @return array<string, mixed>|false
     */
    public function withoutLegend(array|false $form): array|false
    {
        return $form === false ? false : ['requiredIndicator' => 'text'] + $form;
    }

    public function formField(string $content, \GF_Field $field): string
    {
        if (\GFCommon::is_form_editor() || \GFCommon::is_entry_detail()) {
            return $content;
        }

        if ($field->isRequired || in_array($field->type, self::FIELDS_WITHOUT_ANSWER, true)) {
            return $this->withoutMark($content);
        }

        $optional = sprintf('$1 <span class="gfield_optional">(%s)</span>$3', esc_html__('optioneel', 'minomarkt'));

        return (string) preg_replace(self::LABEL_END, $optional, $content, 1);
    }

    public function withoutMark(string $markup): string
    {
        return (string) preg_replace(self::MARK, '', $markup);
    }
}
