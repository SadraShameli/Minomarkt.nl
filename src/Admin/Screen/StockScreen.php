<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Availability\AvailabilityToggleInput;
use App\Product\Availability\AvailabilityCatalog;
use App\Product\Availability\AvailabilityOutcome;
use App\Product\Availability\AvailabilityPause;
use App\Product\Availability\AvailabilityTarget;

final class StockScreen extends AbstractMenuScreen
{
    private const MAX_LABEL_LENGTH = 60;

    private const MAX_TITLE_TERM = 30;

    public function __construct(private readonly AvailabilityCatalog $catalog)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Stock;
    }

    public function build(ScreenRequest $request): Screen
    {
        $view = StockView::fromArgument($request->argument);

        return match ($view->filter) {
            StockFilter::Catalog => $this->catalog($request, $view),
            StockFilter::Unavailable => $this->unavailable($request, $view),
            StockFilter::Search => $this->search($request, $view),
            StockFilter::Detail => $this->detail($request, $view),
        };
    }

    private function detail(ScreenRequest $request, StockView $view): Screen
    {
        $back = $view->back ?? StockView::unavailable();
        $navigation = new ButtonRow([
            Button::navigate(__('‹ Terug naar voorraad', 'minomarkt'), $this->route(), $back->argument(), $request->page),
            Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), $view->argument(), $request->page),
        ]);
        $target = $this->catalog->findByKey($view->targetKey);
        if ($target === null) {
            return $this->menu(Icon::Warning, __('Voorraad', 'minomarkt'), [new ScreenSection(null, [
                self::emptyLine(AvailabilityOutcome::Stale->message()),
            ])], [], $navigation);
        }

        $pause = AvailabilityPause::read($target->postId, $target->key());
        $paused = !$target->available && $target->manualBlock === null && $pause !== null && $pause->version === $target->version();
        $website = [ScreenLine::text(
            $target->available ? __('Beschikbaar', 'minomarkt') : __('Uitgeschakeld', 'minomarkt'),
            $target->available ? Icon::On : Icon::Off,
        )];
        if ($paused) {
            $website[] = ScreenLine::text(sprintf(__('Automatisch aan vanaf %s (websitetijd).', 'minomarkt'), wp_date('d-m H:i', $pause->expiresAt)), Icon::Time);
        }

        $rows = [];
        if ($target->manualBlock !== null) {
            $website[] = ScreenLine::text($target->manualBlock->message(), Icon::Locked);
        } else {
            $rows[] = new ButtonRow([$this->availabilityButton(
                $target,
                $view,
                $request->page,
                $target->available ? __('Zet uit', 'minomarkt') : __('Zet aan', 'minomarkt'),
                !$target->available,
            )]);
            if ($target->available) {
                $rows[] = new ButtonRow([$this->availabilityButton($target, $view, $request->page, __('Uit tot morgen', 'minomarkt'), false, untilTomorrow: true)]);
            } elseif ($paused) {
                $rows[] = new ButtonRow([$this->availabilityButton($target, $view, $request->page, __('Laat uitgeschakeld', 'minomarkt'), false)]);
            }
        }

        $checklist = [
            ScreenLine::text(__('Zoek hetzelfde product of dezelfde optie in het Partner Hub-menu.', 'minomarkt'), Icon::Search),
            ScreenLine::text(
                $target->available
                    ? __('Controleer of het item daar ook beschikbaar is.', 'minomarkt')
                    : __('Controleer of het item daar ook uitstaat.', 'minomarkt'),
                Icon::Warning,
            ),
        ];
        if ($paused) {
            $checklist[] = ScreenLine::text(__('Controleer morgen opnieuw of het item daar aan kan.', 'minomarkt'), Icon::Time);
        }

        return $this->menu(Icon::On, PlainText::truncate($target->label, self::MAX_LABEL_LENGTH), [
            new ScreenSection(sprintf(__('Website · %s', 'minomarkt'), $target->context), $website),
            new ScreenSection(__('Thuisbezorgd · handmatig controleren', 'minomarkt'), $checklist),
        ], $rows, $navigation);
    }

    private function availabilityButton(AvailabilityTarget $target, StockView $view, int $page, string $label, bool $available, bool $untilTomorrow = false): Button
    {
        return Button::action(
            $label,
            AdminActionKey::AvailabilityToggle,
            AvailabilityToggleInput::forTarget($target, $available, $view, $page, $untilTomorrow)->argument(),
        );
    }

    private function unavailable(ScreenRequest $request, StockView $view): Screen
    {
        $off = $this->catalog->unavailable();
        $targets = $off;

        $pinned = $view->pinnedKey !== '' ? $this->catalog->findByKey($view->pinnedKey) : null;
        if ($pinned !== null && !in_array($pinned->key(), array_map(static fn (AvailabilityTarget $target): string => $target->key(), $off), true)) {
            $targets[] = $pinned;
            usort($targets, static fn (AvailabilityTarget $a, AvailabilityTarget $b): int => strcasecmp($a->label, $b->label));
        }

        $headline = $off === []
            ? ScreenLine::text(__('Er staan geen producten of opties uit op de website.', 'minomarkt'), Icon::On)
            : ScreenLine::text(sprintf(_n(
                '%d product of optie staat uit op de website.',
                '%d producten of opties staan uit op de website.',
                count($off),
                'minomarkt',
            ), count($off)), Icon::Off);

        return $this->listing($request, $view, $targets, [$headline], __('Voorraad', 'minomarkt'), [
            new ButtonRow([
                Button::navigate(Icon::Search->label(__('Alle producten en opties', 'minomarkt')), ScreenRoute::Stock, StockView::catalog()->argument()),
                Button::navigate(Icon::Deposit->label(__('Statiegeld', 'minomarkt')), ScreenRoute::Deposit),
            ]),
        ]);
    }

    private function search(ScreenRequest $request, StockView $view): Screen
    {
        $targets = $this->catalog->search($view->term);
        $headline = $targets === []
            ? ScreenLine::text(sprintf(__('Geen resultaat voor “%s”. Probeer een kortere of andere productnaam.', 'minomarkt'), PlainText::truncate($view->term, self::MAX_TITLE_TERM)), Icon::Search)
            : ScreenLine::text(sprintf(_n('%d resultaat gevonden.', '%d resultaten gevonden.', count($targets), 'minomarkt'), count($targets)), Icon::Search);

        return $this->listing(
            $request,
            $view,
            $targets,
            [$headline],
            sprintf('%s · “%s”', __('Voorraad', 'minomarkt'), PlainText::truncate($view->term, self::MAX_TITLE_TERM)),
            [new ButtonRow([Button::navigate(__('Alle producten en opties', 'minomarkt'), ScreenRoute::Stock, StockView::catalog()->argument())])],
        );
    }

    /**
     * @param list<AvailabilityTarget> $targets
     * @param list<ScreenLine>         $lines
     * @param list<ButtonRow>          $extraRows
     */
    private function listing(ScreenRequest $request, StockView $view, array $targets, array $lines, string $title, array $extraRows): Screen
    {
        $slice = PageSlice::of($targets, $request->page);
        $options = array_map(
            fn (AvailabilityTarget $target): SelectOption => new SelectOption(
                PlainText::truncate(sprintf('%s %s · %s', ($target->available ? Icon::On : Icon::Off)->glyph(), $target->label, $target->context), self::MAX_LABEL_LENGTH),
                ButtonTarget::navigate(
                    $this->route(),
                    StockView::detail($target->key(), $view)->argument(),
                    $slice->page,
                ),
            ),
            $slice->items,
        );

        if ($options !== []) {
            $lines[] = ScreenLine::text(__('Open een product of optie om de beschikbaarheid op de website te bekijken.', 'minomarkt'));
        }

        return $this->menu(
            Icon::On,
            $title,
            [new ScreenSection(null, $lines)],
            $extraRows,
            $this->refreshRow($request, ScreenRoute::Home, $view->argument()),
            $slice->pagination(ScreenRoute::Stock, $view->argument()),
            false,
            $options !== [] ? new ScreenSelect(__('Kies een product of optie', 'minomarkt'), $options) : null,
        );
    }

    private function catalog(ScreenRequest $request, StockView $view): Screen
    {
        $targets = $this->catalog->all();
        usort($targets, static fn (AvailabilityTarget $a, AvailabilityTarget $b): int => strcasecmp($a->label, $b->label));
        $lines = $targets === []
            ? [self::emptyLine(__('Er zijn geen producten of opties om te tonen.', 'minomarkt'))]
            : [new ScreenLine([
                new TextSpan(__('Liever zoeken op naam? Stuur bijvoorbeeld ', 'minomarkt')),
                TextSpan::code('/uit falafel'),
                new TextSpan(__(' of ', 'minomarkt')),
                TextSpan::code('/aan falafel'),
                new TextSpan('.'),
            ])];

        return $this->listing($request, $view, $targets, $lines, __('Alle producten en opties', 'minomarkt'), [
            new ButtonRow([Button::navigate(Icon::Off->label(__('Alleen uitgeschakeld', 'minomarkt')), $this->route())]),
        ]);
    }
}
