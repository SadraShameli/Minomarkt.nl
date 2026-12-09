<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenLine;
use App\Admin\Screen\SelectOption;
use App\Admin\Screen\TextSpan;

final class ScreenTextRenderer
{
    private const INDENT = '  ';

    public static function render(Screen $screen): string
    {
        $blocks = [];

        if ($screen->title !== '') {
            $blocks[] = $screen->icon !== null ? $screen->icon->label($screen->title) : $screen->title;
        }

        foreach ($screen->sections as $section) {
            $lines = array_map(self::line(...), $section->lines);
            if ($section->heading !== null && $section->heading !== '') {
                array_unshift($lines, $section->heading);
            }

            $blocks[] = implode("\n", $lines);
        }

        if ($screen->select !== null) {
            $blocks[] = implode("\n", array_map(static fn (SelectOption $option): string => self::INDENT . $option->label, $screen->select->options));
        }

        if ($screen->pagination !== null && $screen->pagination->isPaged()) {
            $blocks[] = sprintf(__('Pagina %1$d van %2$d (--page=%3$d voor de volgende)', 'minomarkt'), $screen->pagination->page + 1, $screen->pagination->totalPages, $screen->pagination->page + 2);
        }

        return implode("\n\n", array_filter($blocks, static fn (string $block): bool => $block !== ''));
    }

    public static function line(ScreenLine $line): string
    {
        $text = implode('', array_map(static fn (TextSpan $span): string => $span->text, $line->spans));

        return $line->icon !== null ? $line->icon->label($text) : $text;
    }
}
