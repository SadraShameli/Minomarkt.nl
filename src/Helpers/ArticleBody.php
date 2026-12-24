<?php

declare(strict_types=1);

namespace App\Helpers;

final class ArticleBody
{
    private const int TOP_DEPTH = 3;

    private const string ENTER_ATTRIBUTE = 'data-mino-enter';

    /** @var list<string> */
    private const array HEADINGS = ['H2', 'H3', 'H4'];

    /** @var list<string> */
    private const array LISTS = ['UL', 'OL'];

    public static function animated(string $html): string
    {
        $processor = \WP_HTML_Processor::create_fragment($html);
        if ($processor === null) {
            return $html;
        }

        $insideList = false;
        while ($processor->next_tag()) {
            $tag = (string) $processor->get_tag();
            $depth = $processor->get_current_depth();
            if ($depth === self::TOP_DEPTH) {
                $insideList = in_array($tag, self::LISTS, true);
                if (!$insideList) {
                    $processor->set_attribute(self::ENTER_ATTRIBUTE, in_array($tag, self::HEADINGS, true) ? 'title' : 'rise');
                }
            } elseif ($insideList && $tag === 'LI' && $depth === self::TOP_DEPTH + 1) {
                $processor->set_attribute(self::ENTER_ATTRIBUTE, 'rise');
            }
        }

        return $processor->get_updated_html();
    }
}
