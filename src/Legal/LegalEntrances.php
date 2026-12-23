<?php

declare(strict_types=1);

namespace App\Legal;

final class LegalEntrances
{
    private const string ATTRIBUTE = 'data-mino-enter';

    /** @var list<string> */
    private const array WHOLE_TAGS = ['DETAILS', 'LI'];

    public static function mark(string $html): string
    {
        $processor = new \WP_HTML_Tag_Processor($html);
        $depth = 0;

        while ($processor->next_tag(['tag_closers' => 'visit'])) {
            $tag = (string) $processor->get_tag();
            $isWhole = in_array($tag, self::WHOLE_TAGS, true);
            if ($processor->is_tag_closer()) {
                $depth -= $isWhole ? 1 : 0;
                continue;
            }

            $entrance = $depth === 0 ? TextEntrance::forTag($tag) : null;
            if ($entrance !== null) {
                $processor->set_attribute(self::ATTRIBUTE, $entrance->value);
            }
            $depth += $isWhole ? 1 : 0;
        }

        return $processor->get_updated_html();
    }
}
