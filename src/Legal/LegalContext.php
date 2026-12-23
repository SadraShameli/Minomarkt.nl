<?php

declare(strict_types=1);

namespace App\Legal;

use App\Reading\TextHeadings;

final class LegalContext
{
    private const string INTRODUCTION = '~^\s*<p[^>]*>\s*<em>((?:(?!</em>).)*)</em>\s*</p>~s';

    /**
     * @return array{document: LegalDocument}
     */
    public static function build(string $html): array
    {
        $introduction = preg_match(self::INTRODUCTION, $html, $match) === 1 ? $match[1] : '';
        $body = $introduction === '' ? $html : substr($html, strlen($match[0]));
        $headings = TextHeadings::read($body);

        return [
            'document' => new LegalDocument(
                $introduction,
                LegalEntrances::mark($headings->mark($body)),
                array_values($headings->sections),
                $headings->consent,
                $headings->consent === null ? LegalDrawing::Lock : LegalDrawing::Cookie,
            ),
        ];
    }
}
