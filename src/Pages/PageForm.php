<?php

declare(strict_types=1);

namespace App\Pages;

use App\Forms\SiteForm;

final readonly class PageForm
{
    private const string UNNAMED = 'form';

    private function __construct(
        public SiteForm $form,
        public string $name,
        public string $title,
        public string $text,
        public string $anchor,
    ) {
    }

    public static function of(?PageBlock $block): ?self
    {
        $form = $block !== null ? SiteForm::find($block->text('form')) : null;
        if ($block === null || $form === null) {
            return null;
        }

        $title = $block->text('title');

        return new self($form, $title !== '' ? $title : self::UNNAMED, $title, $block->text('description'), $block->anchor());
    }
}
