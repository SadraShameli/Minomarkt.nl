<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Cli\AdminAuditCommand;
use App\Cli\AdminRolesCommand;
use App\Cli\AlgoliaConfigureCommand;
use App\Cli\AlgoliaRankingCommand;
use App\Cli\AlgoliaReindexCommand;
use App\Cli\AlgoliaSyncCommand;
use App\Cli\AvailabilityCommand;
use App\Cli\CacheCommand;
use App\Cli\ChatCommandsSyncCommand;
use App\Cli\ChatScreenCommand;
use App\Cli\ChatWebhookCommand;
use App\Cli\CommandRegistry;
use App\Cli\ContentUpgradeCommand;
use App\Cli\CouponCommand;
use App\Cli\CustomerLookupCommand;
use App\Cli\DepositAuditCommand;
use App\Cli\DigestEveningCommand;
use App\Cli\DigestMorningCommand;
use App\Cli\FormsCommand;
use App\Cli\GoogleMenuSyncCommand;
use App\Cli\LoyaltyAdjustCommand;
use App\Cli\LoyaltyExpireCommand;
use App\Cli\LoyaltyStatsCommand;
use App\Cli\MailTestCommand;
use App\Cli\OrdersListCommand;
use App\Cli\ImportFormEntriesCommand;
use App\Cli\LegalTextsCommand;
use App\Cli\NewsletterSignupsCommand;
use App\Cli\NewsletterTemplateCommand;
use App\Cli\OptionStockReconcileCommand;
use App\Cli\PhotosMakeCommand;
use App\Cli\PhotosQueueCommand;
use App\Cli\PickupCloseCommand;
use App\Cli\PickupReminderCommand;
use App\Cli\PickupRescheduleCommand;
use App\Cli\PreordersCommand;
use App\Cli\PrintCommand;
use App\Cli\ProfileCleanCommand;
use App\Cli\ProfileExportCommand;
use App\Cli\ProfileReportCommand;
use App\Cli\ProfileStartCommand;
use App\Cli\ProfileStatusCommand;
use App\Cli\ProfileStopCommand;
use App\Cli\ReviewRequestCommand;
use App\Cli\Schedule\DailySchedule;
use App\Cli\Schedule\IntervalSchedule;
use App\Cli\Schedule\ScheduleListCommand;
use App\Cli\Schedule\ScheduleRunCommand;
use App\Cli\StaffPrepCommand;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;

final class CliModule extends Module
{
    private const int MORNING_DIGEST_HOUR = 9;

    private const int EVENING_DIGEST_HOUR = 21;

    private const int STAFF_PREP_INTERVAL_MINUTES = 2;

    private const int PICKUP_REMINDER_INTERVAL_MINUTES = 5;

    private const int NEWSLETTER_SIGNUP_INTERVAL_MINUTES = 5;

    private const int OPTION_STOCK_RECONCILE_INTERVAL_MINUTES = 5;

    private const int PHOTO_QUEUE_INTERVAL_MINUTES = 5;

    private const int REVIEW_REQUEST_HOUR = 11;

    private const int LOYALTY_EXPIRY_HOUR = 3;

    private const int ALGOLIA_RANKING_HOUR = 4;

    private const int ALGOLIA_SYNC_HOUR = 5;

    private const int GOOGLE_MENU_SYNC_INTERVAL_MINUTES = 60;

    private const int PROFILE_CLEANUP_HOUR = 4;

    public function __construct(private readonly AdminModule $admin, private readonly GoogleComposition $google)
    {
    }

    public function boot(): void
    {
        $runtime = $this->admin->runtime();
        $services = $runtime->services;

        $commands = new CommandRegistry();
        $commands
            ->register(new DigestMorningCommand($services->digest), new DailySchedule(self::MORNING_DIGEST_HOUR))
            ->register(new DigestEveningCommand($services->digest), new DailySchedule(self::EVENING_DIGEST_HOUR))
            ->register(new StaffPrepCommand($services->notifications->chatNotifications), new IntervalSchedule(self::STAFF_PREP_INTERVAL_MINUTES))
            ->register(new PickupReminderCommand(), new IntervalSchedule(self::PICKUP_REMINDER_INTERVAL_MINUTES))
            ->register(new ReviewRequestCommand(), new DailySchedule(self::REVIEW_REQUEST_HOUR))
            ->register(new LoyaltyExpireCommand(), new DailySchedule(self::LOYALTY_EXPIRY_HOUR))
            ->register(new NewsletterSignupsCommand(), new IntervalSchedule(self::NEWSLETTER_SIGNUP_INTERVAL_MINUTES))
            ->register(new OptionStockReconcileCommand(ProductOptions::inventory()), new IntervalSchedule(self::OPTION_STOCK_RECONCILE_INTERVAL_MINUTES))
            ->register(new NewsletterTemplateCommand())
            ->register(new ImportFormEntriesCommand())
            ->register(new CacheCommand($runtime->actions, $services->executor))
            ->register(new DepositAuditCommand($runtime->printer, $services->deposits))
            ->register(new PickupCloseCommand($runtime->actions, $services->executor, $services->closures))
            ->register(new AvailabilityCommand($runtime->actions, $services->executor, $services->availability))
            ->register(new OrdersListCommand($runtime->printer))
            ->register(new ChatScreenCommand($runtime->printer))
            ->register(new ChatWebhookCommand($runtime->actions, $services->executor, $services->registrars))
            ->register(new ChatCommandsSyncCommand($runtime->actions, $services->executor))
            ->register(new CustomerLookupCommand($runtime->printer))
            ->register(new FormsCommand($runtime->printer))
            ->register(new PrintCommand($runtime->actions, $services->executor, $runtime->printer))
            ->register(new CouponCommand($runtime->actions, $services->executor, $runtime->printer, $services->coupons))
            ->register(new LoyaltyAdjustCommand($runtime->actions, $services->executor, $services->customers, $services->adjuster))
            ->register(new PickupRescheduleCommand($runtime->actions, $services->executor))
            ->register(new LoyaltyStatsCommand($runtime->printer))
            ->register(new MailTestCommand())
            ->register(new PreordersCommand($runtime->printer, $services->preorders))
            ->register(new AdminRolesCommand($runtime->printer, $services->notifications->administrators))
            ->register(new AdminAuditCommand($runtime->printer, $services->auditLog))
            ->register(new AlgoliaConfigureCommand())
            ->register(new AlgoliaReindexCommand())
            ->register(new LegalTextsCommand())
            ->register(new ContentUpgradeCommand())
            ->register(new AlgoliaSyncCommand(), new DailySchedule(self::ALGOLIA_SYNC_HOUR))
            ->register(new AlgoliaRankingCommand(), new DailySchedule(self::ALGOLIA_RANKING_HOUR))
            ->register(new GoogleMenuSyncCommand($this->google->menuSynchronizer(...)), new IntervalSchedule(self::GOOGLE_MENU_SYNC_INTERVAL_MINUTES))
            ->register(new ProfileStartCommand())
            ->register(new ProfileStopCommand())
            ->register(new ProfileStatusCommand())
            ->register(new ProfileReportCommand())
            ->register(new ProfileExportCommand())
            ->register(new ProfileCleanCommand(), new DailySchedule(self::PROFILE_CLEANUP_HOUR))
            ->register(new PhotosMakeCommand())
            ->register(new PhotosQueueCommand(), new IntervalSchedule(self::PHOTO_QUEUE_INTERVAL_MINUTES))
            ->register(new ScheduleRunCommand($commands))
            ->register(new ScheduleListCommand($commands))
            ->boot();
    }
}
