<?php

declare(strict_types=1);

namespace App\Pages;

use App\ThirdParty\GravityForms\ActiveForm;

final readonly class PageForm
{
    private const string UNNAMED = 'form';

    private function __construct(
        public int $id,
        public string $name,
        public string $title,
        public string $text,
        public string $anchor,
    ) {
    }

    public static function of(?PageBlock $block): ?self
    {
        $id = $block !== null ? ActiveForm::id($block->text('form')) : null;
        if ($block === null || $id === null) {
            return null;
        }

        $title = $block->text('title');

        return new self($id, $title !== '' ? $title : self::UNNAMED, $title, $block->text('description'), $block->anchor());
    }
}
