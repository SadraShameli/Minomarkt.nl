<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Forms\Definition\CateringTimes;
use App\Pages\CateringAmount;
use App\Pages\CateringAmounts;
use App\Pages\CateringContext;
use App\Pages\PageQuestions;
use App\ThirdParty\ACF\Blocks\BlockAccordion;
use App\ThirdParty\ACF\Blocks\BlockForm;

final readonly class CateringStep implements ContentUpgradeStep
{
    private const string ARTICLE = 'catering-hoeveel-eten-per-persoon';

    public function name(): string
    {
        return 'catering';
    }

    public function pending(): array
    {
        $page = self::page();

        return array_values(array_filter([
            $page->block(BlockForm::class)->knows(CateringAmounts::DISHES) ? '' : sprintf(
                __('Catering, blok "Formulier": %d gerechten met advies, het artikel en de afhaaltijden in het blok zetten.', 'minomarkt'),
                count(self::amounts()),
            ),
            $page->block(BlockAccordion::class)->knows(PageQuestions::PHOTO) ? '' : __('Catering, blok "Vragen": de foto naast de vragen in het blok zetten.', 'minomarkt'),
        ]));
    }

    public function run(): void
    {
        $page = self::page();
        $form = $page->block(BlockForm::class);
        if (!$form->knows(CateringAmounts::DISHES)) {
            $page->replace($form
                ->set(CateringTimes::FIRST, CateringTimes::USUAL_FIRST)
                ->set(CateringTimes::LAST, CateringTimes::USUAL_LAST)
                ->set(CateringAmounts::TITLE, __('Pizza\'s, schotels en salades', 'minomarkt'))
                ->setRows(CateringAmounts::DISHES, self::amounts())
                ->set(CateringAmounts::ARTICLE, self::idOf(self::ARTICLE, PostType::KnowledgeBase)));
        }

        $questions = $page->block(BlockAccordion::class);
        if (!$questions->knows(PageQuestions::PHOTO)) {
            $page->replace($questions->set(PageQuestions::PHOTO, (string) (CateringContext::usualQuestionsPhoto()->ID ?? '')));
        }

        $page->save();
    }

    private static function page(): PageDraft
    {
        return PageDraft::open(OptionsRepository::instance()->restaurant()->cateringPageId(), 'Catering');
    }

    /**
     * @return list<array<string, string>>
     */
    private static function amounts(): array
    {
        $amounts = [
            'mino-mix-special' => [__('Pizza\'s', 'minomarkt'), __('Reken op een halve tot een hele pizza per volwassene, afhankelijk van wat er nog meer op tafel staat.', 'minomarkt')],
            'mino-mix-schotel' => [__('Schotels', 'minomarkt'), __('Reken op één schotel, kapsalon of hele maaltijd per volwassene. Kinderen eten meestal ongeveer de helft.', 'minomarkt')],
            'mix-salade' => [__('Salades', 'minomarkt'), __('Eén salade voor drie à vier personen als bijgerecht, of één per persoon als maaltijd.', 'minomarkt')],
        ];
        $rows = [];
        foreach ($amounts as $dish => [$title, $text]) {
            $id = self::idOf($dish, PostType::Product);
            if ($id !== '') {
                $rows[] = [CateringAmount::TITLE => $title, CateringAmount::TEXT => $text, CateringAmount::DISH => $id];
            }
        }

        return $rows;
    }

    private static function idOf(string $slug, PostType $type): string
    {
        $post = get_page_by_path($slug, OBJECT, $type->value);

        return $post instanceof \WP_Post && $post->post_status === PostStatus::Publish->value ? (string) $post->ID : '';
    }
}
