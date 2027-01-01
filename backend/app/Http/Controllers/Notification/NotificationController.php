<?php

declare(strict_types=1);

namespace Http\Controllers\Notification;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Notification\NotificationService;

class NotificationController
{
    private NotificationService $notificationService;

    public function __construct(Database $db)
    {
        $this->notificationService = new NotificationService($db);
    }

    public function index(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 15),
            'status' => Request::query('status'),
            'read' => Request::query('read'),
            'type' => Request::query('type'),
        ];

        $data = $this->notificationService->list(
            (int) $merchant['id'],
            (int) $user['id'],
            $filters
        );

        Response::success(
            data: $data,
            message: 'Notifications retrieved successfully.'
        );
    }

    public function unreadCount(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $count = $this->notificationService->unreadCount(
            (int) $merchant['id'],
            (int) $user['id']
        );

        Response::success(
            data: ['unread_count' => $count],
            message: 'Unread notification count retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     */
    public function markRead(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = $this->resolveNotificationId();
        if ($id <= 0) {
            Response::validation(['id' => ['Valid notification ID is required.']]);
        }

        try {
            $data = $this->notificationService->markAsRead(
                (int) $merchant['id'],
                (int) $user['id'],
                $id
            );

            Response::success(
                data: $data,
                message: 'Notification marked as read.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 404);
        }
    }

    public function markAllRead(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->notificationService->markAllAsRead(
            (int) $merchant['id'],
            (int) $user['id']
        );

        Response::success(
            data: $data,
            message: 'All notifications marked as read.'
        );
    }

    /**
     * @throws JsonException
     */
    public function destroy(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = $this->resolveNotificationId();
        if ($id <= 0) {
            Response::validation(['id' => ['Valid notification ID is required.']]);
        }

        try {
            $data = $this->notificationService->delete(
                (int) $merchant['id'],
                (int) $user['id'],
                $id
            );

            Response::success(
                data: $data,
                message: 'Notification deleted successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 404);
        }
    }

    private function resolveNotificationId(): int
    {
        $queryId = Request::query('id');
        if ($queryId !== null && is_numeric($queryId)) {
            return (int) $queryId;
        }

        if (Request::expectsJson()) {
            $body = Request::json();
            if (isset($body['id']) && is_numeric($body['id'])) {
                return (int) $body['id'];
            }
        }

        return 0;
    }
}
