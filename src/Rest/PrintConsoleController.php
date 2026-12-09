<?php

declare(strict_types=1);

namespace App\Rest;

use App\ThirdParty\Printing\Jobs\PrintConsoleRoute;
use App\ThirdParty\Printing\Jobs\PrintAcknowledgement;
use App\ThirdParty\Printing\Jobs\PrintBoard;
use App\ThirdParty\Printing\Jobs\PrintDispatcher;
use App\ThirdParty\Printing\Jobs\PrintInput;
use App\ThirdParty\Printing\Jobs\PrintJobConflict;
use App\ThirdParty\Printing\Jobs\PrintJobView;
use App\ThirdParty\Printing\Jobs\PrintJobReference;
use App\ThirdParty\Printing\Jobs\PrintPairing;
use App\ThirdParty\Printing\Jobs\PrinterSettings;
use App\ThirdParty\Printing\Jobs\PrinterOption;

final class PrintConsoleController extends PrintController
{
    public function __construct(private readonly PrintDispatcher $dispatcher)
    {
    }

    public function registerRoutes(): void
    {
        foreach (PrintConsoleRoute::cases() as $route) {
            $this->route('print/' . $route->value, ['methods' => $route->method(), 'permission_callback' => [$this, 'requireManager'], 'callback' => [$this, $route->handler()]]);
        }
    }

    public function board(): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function (): PrintBoard {
            $now = time();
            $this->dispatcher->importLegacy();
            $this->dispatcher->expire($now);
            $jobs = [];
            foreach ($this->dispatcher->jobs->forBoard() as $job) {
                $view = PrintJobView::build($job);
                if ($view !== null) {
                    $jobs[] = $view;
                }
            }

            return new PrintBoard($now, $jobs, $this->dispatcher->stations->all(), PrinterSettings::load($this->dispatcher->stations));
        });
    }

    public function requestJob(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(fn (): PrintJobReference => new PrintJobReference($this->dispatcher->request(
            orderId: PrintInput::integer($request, 'orderId'),
            requestId: PrintInput::uuid($request, 'requestId'),
            layout: PrintInput::layout($request),
            stationId: PrintInput::uuid($request, 'stationId'),
            ready: true,
            now: time(),
        )->id));
    }

    public function activate(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(fn (): PrintJobReference => new PrintJobReference($this->dispatcher->activate(
            PrintInput::uuid($request, 'jobId'),
            PrintInput::uuid($request, 'stationId'),
            PrintInput::layout($request),
            $request->get_param('confirmUncertain') === true,
            time(),
        )->id));
    }

    public function cancel(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(fn (): PrintJobReference => new PrintJobReference($this->dispatcher->cancel(PrintInput::uuid($request, 'jobId'), time())->id));
    }

    public function pair(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintPairing {
            $name = PrintInput::text($request, 'name', 80);
            if ($name === '') {
                throw new PrintJobConflict(__('Geef het printerstation een naam.', 'minomarkt'));
            }
            $key = bin2hex(random_bytes(32));
            $station = $this->dispatcher->stations->create($name, PrintInput::layout($request), $key);

            return new PrintPairing($station, $key);
        });
    }

    public function revoke(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintAcknowledgement {
            $this->dispatcher->stations->revoke(PrintInput::uuid($request, 'stationId'));

            return new PrintAcknowledgement();
        });
    }

    public function settings(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        return $this->respond(function () use ($request): PrintAcknowledgement {
            $stationId = PrintInput::text($request, 'stationId', 36);
            $layout = PrintInput::layout($request);
            $automatic = $request->get_param('automatic');
            if (!is_bool($automatic)) {
                throw new PrintJobConflict(__('Ongeldige instelling voor automatisch afdrukken.', 'minomarkt'));
            }
            if ($stationId !== '') {
                $this->dispatcher->requireStation($stationId, $layout);
            } elseif ($automatic) {
                throw new PrintJobConflict(__('Koppel eerst een printerstation.', 'minomarkt'));
            }
            update_option(PrinterOption::Station->value, $stationId, false);
            update_option(PrinterOption::Layout->value, $layout->value, false);
            update_option(PrinterOption::Automatic->value, $automatic ? '1' : '0', false);

            return new PrintAcknowledgement();
        });
    }

}
