<?php

declare(strict_types=1);

namespace App\Core;

final class RequiredFieldMarks implements Bootable
{
    private const string GRAVITY_MARK = '~\s*<span class="gfield_required"><span class="gfield_required [^"]*">[^<]*</span></span>~';
    private const string GRAVITY_REPLACEMENT = ' <span class="gfield_required" aria-hidden="true">*</span>';
    private const string WOO_OPTIONAL = '~(?:&nbsp;|\s)*<span class="optional">[^<]*</span>~';

    public function boot(): void
    {
        add_filter('gform_pre_render', [$this, 'withoutLegend']);
        add_filter('gform_field_content', [$this, 'gravityField']);
        add_filter('woocommerce_form_field', [$this, 'wooField']);
    }

    /**
     * @param array<string, mixed>|false $form
     * @return array<string, mixed>|false
     */
    public function withoutLegend(array|false $form): array|false
    {
        return $form === false ? false : ['requiredIndicator' => 'text'] + $form;
    }

    public function gravityField(string $content): string
    {
        return (string) preg_replace(self::GRAVITY_MARK, self::GRAVITY_REPLACEMENT, $content);
    }

    public function wooField(string $markup): string
    {
        return (string) preg_replace(self::WOO_OPTIONAL, '', $markup);
    }
}
