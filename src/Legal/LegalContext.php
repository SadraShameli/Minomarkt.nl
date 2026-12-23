<?php

declare(strict_types=1);

namespace App\Legal;

use App\Reading\TextHeadings;
use Timber\Timber;

final class LegalContext
{
    private const string INTRODUCTION = '~(<div id="cmplz-document"[^>]*>)\s*<p[^>]*>\s*<i>((?:(?!</i>).)*)</i>\s*(?:<br\s*/?>\s*)*</p>~s';

    private const string COOKIE_GROUP = '~<div class="cookies-per-purpose">.*?(?=<div class="cookies-per-purpose">|</details>)~s';

    private const string COOKIE_TABLE_VIEW = 'legal/cookie-table.twig';

    /**
     * @return array{document: LegalDocument}
     */
    public static function build(string $html): array
    {
        $introduction = preg_match(self::INTRODUCTION, $html, $match) === 1 ? $match[2] : '';
        $body = $introduction === '' ? $html : str_replace($match[0], $match[1], $html);
        $headings = TextHeadings::read($body);

        return [
            'document' => new LegalDocument(
                $introduction,
                LegalEntrances::mark(self::withCookieTables($headings->mark($body))),
                array_values($headings->sections),
                $headings->consent,
                $headings->consent === null ? LegalDrawing::Lock : LegalDrawing::Cookie,
            ),
        ];
    }

    private static function withCookieTables(string $html): string
    {
        $result = preg_replace_callback(
            self::COOKIE_GROUP,
            static fn (array $match): string => self::cookieTable($match[0]),
            $html,
        );
        if ($result === null) {
            throw new \RuntimeException('The cookie groups could not be read: ' . preg_last_error_msg());
        }

        return $result;
    }

    private static function cookieTable(string $group): string
    {
        $table = CookieTable::parse($group);
        if ($table === null) {
            error_log('[Mino Legal] A Complianz cookie group has an unknown structure; showing the markup of the plugin instead.');

            return $group;
        }

        return (string) Timber::compile(self::COOKIE_TABLE_VIEW, ['table' => $table]);
    }
}
