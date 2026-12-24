<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Content\PageText;
use App\Legal\LegalPage;

final readonly class PrivacyStep implements ContentUpgradeStep
{
    private const string SECTION = '<summary>1.1 Contact';

    private const string SECTION_END = '</details>';

    private const string CONSENT = '<p><a href="https://cookiedatabase.org/legal-bases/#consent">Na het verlenen van toestemming.</a></p>';

    private const string ANSWER = '<p>Wij gebruiken deze gegevens om uw vraag of aanvraag te beantwoorden en, als u dat wilt, een overeenkomst voor te bereiden. Dat is ook ons gerechtvaardigd belang.</p>';

    private const string FORMER_DATE = 'voor het laatst bijgewerkt op 23 december 2026';

    private const string DATE = 'voor het laatst bijgewerkt op 24 december 2026';

    public function name(): string
    {
        return 'privacy';
    }

    public function pending(): array
    {
        return self::position(self::page()->post_content) === null
            ? []
            : [__('Privacybeleid, 1.1 Contact: de grondslag voor formulieren aanpassen.', 'minomarkt')];
    }

    public function run(): void
    {
        $page = self::page();
        $position = self::position($page->post_content);
        if ($position !== null) {
            $text = substr_replace($page->post_content, self::ANSWER, $position, strlen(self::CONSENT));
            PageText::write($page, str_replace(self::FORMER_DATE, self::DATE, $text));
        }
    }

    private static function page(): \WP_Post
    {
        return LegalPage::PrivacyPolicy->post();
    }

    private static function position(string $text): ?int
    {
        $start = strpos($text, self::SECTION);
        $end = $start === false ? false : strpos($text, self::SECTION_END, $start);
        $position = $start === false ? false : strpos($text, self::CONSENT, $start);

        return $position === false || $end === false || $position > $end ? null : $position;
    }
}
