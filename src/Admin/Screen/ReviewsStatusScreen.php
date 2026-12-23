<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\ThirdParty\Woo\Reviews\ReviewOutcomeTally;
use App\ThirdParty\Woo\Reviews\ReviewStatusQuery;
use Automattic\WooCommerce\Internal\Admin\ProductReviews\Reviews;

final class ReviewsStatusScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    private const string MODERATION_FILTER = 'moderated';

    public function __construct(private readonly ReviewStatusQuery $query)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Reviews;
    }

    public function build(ScreenRequest $request): Screen
    {
        $now = self::now();
        $status = $this->query->todaysCounts($now);

        $requests = [
            new ScreenLine([new TextSpan(__('Vandaag verstuurd: ', 'minomarkt')), TextSpan::bold((string) $status->sentToday)], Icon::Review),
            ScreenLine::text(sprintf(__('Laatste %1$d dagen: %2$d', 'minomarkt'), ReviewStatusQuery::MAX_AGE_DAYS, $status->sentThisWeek)),
        ];

        $requests[] = new ScreenLine([new TextSpan(__('Geschikt voor een beoordelingsverzoek: ', 'minomarkt')), TextSpan::bold((string) $status->eligible)], Icon::Time);
        if ($status->skipped !== []) {
            $requests[] = ScreenLine::text(sprintf(__('Overgeslagen: %s', 'minomarkt'), implode(self::SEPARATOR, array_map(
                static fn (ReviewOutcomeTally $tally): string => sprintf('%d %s', $tally->count, $tally->outcome->staffLabel()),
                $status->skipped,
            ))));
        }

        if (!$status->emailEnabled) {
            $requests[] = new ScreenLine([TextSpan::bold(__('De e-mail “Verzoek om beoordeling” staat uit', 'minomarkt'))], Icon::Off);
        }

        $moderation = $status->awaitingModeration > 0
            ? new ScreenLine([TextSpan::bold(sprintf(_n('%d beoordeling wacht op controle', '%d beoordelingen wachten op controle', $status->awaitingModeration, 'minomarkt'), $status->awaitingModeration))], Icon::Warning)
            : ScreenLine::text(__('Geen beoordelingen te controleren', 'minomarkt'), Icon::On);

        return $this->menu(
            Icon::Review,
            sprintf('%s · %s', __('Beoordelingen en beoordelingsverzoeken', 'minomarkt'), PlainText::date($now)),
            [
                new ScreenSection(__('Automatische beoordelingsverzoeken', 'minomarkt'), $requests),
                new ScreenSection(__('Beoordelingen', 'minomarkt'), [$moderation]),
                new ScreenSection(null, [new ScreenLine([TextSpan::italic(__('Beoordelingsverzoeken worden automatisch verstuurd. Open wp-admin om beoordelingen te bekijken of te controleren.', 'minomarkt'))])]),
            ],
            [new ButtonRow([Button::url(Icon::Link->label(__('Te controleren in wp-admin', 'minomarkt')), add_query_arg('comment_status', self::MODERATION_FILTER, Reviews::get_reviews_page_url()))])],
            $this->refreshRow($request, ScreenRoute::Stats),
        );
    }
}
