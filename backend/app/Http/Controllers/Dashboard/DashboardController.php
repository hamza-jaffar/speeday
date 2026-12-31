<?php

declare(strict_types=1);

namespace Http\Controllers\Dashboard;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use Service\Dashboard\DashboardService;

class DashboardController
{
    private DashboardService $dashboardService;

    public function __construct(Database $db)
    {
        $this->dashboardService = new DashboardService($db);
    }

    public function index(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $days = (int) Request::query('days', 30);

        $data = $this->dashboardService->getOverview((int) $merchant['id'], $days);

        Response::success(
            data: $data,
            message: 'Dashboard overview retrieved successfully.'
        );
    }
}
