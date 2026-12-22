<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

use App\ThirdParty\Notifications\Emails\MailColor;

final class MailLink
{
    private const string FORMAT = '<a class="mail-link" href="%s" style="color:%s;font-weight:700;text-decoration:underline;">%s</a>';

    private const string CLICKABLE = '/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/';

    private const string URL_NOISE = '/^https?:\/\/(?:www\.)?|\/$/';

    private const string SOCIAL_HOST = '/(?:^|\.)(facebook|instagram|linkedin|tiktok|youtube)\.com$/';

    public static function html(string $url, string $labelHtml): string
    {
        return sprintf(self::FORMAT, esc_url($url), MailColor::Primary700->value, $labelHtml);
    }

    public static function inText(string $text): string
    {
        return (string) preg_replace_callback(
            self::CLICKABLE,
            static function (array $link): string {
                $url = html_entity_decode($link[1], ENT_QUOTES);

                return self::html($url, str_starts_with($url, 'mailto:') ? $link[2] : esc_html(self::label($url)));
            },
            make_clickable(esc_html($text)),
        );
    }

    public static function label(string $url): string
    {
        $postId = untrailingslashit($url) !== untrailingslashit(home_url()) ? url_to_postid($url) : 0;

        return $postId > 0 ? html_entity_decode(get_the_title($postId), ENT_QUOTES | ENT_HTML5, 'UTF-8') : self::shortUrl($url);
    }

    public static function shortUrl(string $url): string
    {
        return (string) preg_replace(self::URL_NOISE, '', $url);
    }

    public static function socialName(string $url): string
    {
        return preg_match(self::SOCIAL_HOST, (string) wp_parse_url($url, PHP_URL_HOST), $match) === 1 ? ucfirst($match[1]) : '';
    }

    public static function isHome(string $url): bool
    {
        return untrailingslashit($url) === untrailingslashit(home_url());
    }
}
