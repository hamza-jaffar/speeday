<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Shipment\BulkUploadController;
use Http\Controllers\Shipment\LoadSheetController;
use Http\Controllers\Shipment\PickupRequestController;
use Http\Controllers\Shipment\ShipmentController;
use Http\Controllers\Shipment\ShipmentReturnController;
use Http\Controllers\Shipment\ShipperAdviceController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    // Shipments CRUD & actions
    $router->get('/shipment', [ShipmentController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/shipments', [ShipmentController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/shipments/show', [ShipmentController::class, 'show'])->middleware(Authenticate::class);
    $router->post('/shipments', [ShipmentController::class, 'store'])->middleware(Authenticate::class);
    $router->put('/shipments', [ShipmentController::class, 'update'])->middleware(Authenticate::class);
    $router->delete('/shipments', [ShipmentController::class, 'destroy'])->middleware(Authenticate::class);
    $router->post('/shipments/calculate-charges', [ShipmentController::class, 'calculateCharges'])->middleware(Authenticate::class);
    $router->post('/shipments/book', [ShipmentController::class, 'book'])->middleware(Authenticate::class);
    $router->post('/shipments/cancel', [ShipmentController::class, 'cancel'])->middleware(Authenticate::class);

    // Pickup requests
    $router->get('/shipments/pickups', [PickupRequestController::class, 'index'])->middleware(Authenticate::class);
    $router->post('/shipments/pickups', [PickupRequestController::class, 'store'])->middleware(Authenticate::class);
    $router->post('/shipments/pickups/cancel', [PickupRequestController::class, 'cancel'])->middleware(Authenticate::class);

    // Shipment returns
    $router->get('/shipments/returns', [ShipmentReturnController::class, 'index'])->middleware(Authenticate::class);
    $router->post('/shipments/returns', [ShipmentReturnController::class, 'store'])->middleware(Authenticate::class);
    $router->post('/shipments/returns/cancel', [ShipmentReturnController::class, 'cancel'])->middleware(Authenticate::class);

    // Bulk uploads
    $router->get('/shipments/bulk', [BulkUploadController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/shipments/bulk/show', [BulkUploadController::class, 'show'])->middleware(Authenticate::class);
    $router->get('/shipments/bulk/template', [BulkUploadController::class, 'template'])->middleware(Authenticate::class);
    $router->post('/shipments/bulk/upload', [BulkUploadController::class, 'upload'])->middleware(Authenticate::class);
    $router->post('/shipments/bulk/process', [BulkUploadController::class, 'process'])->middleware(Authenticate::class);

    // Load sheets
    $router->get('/load-sheets', [LoadSheetController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/load-sheets/unassigned', [LoadSheetController::class, 'unassigned'])->middleware(Authenticate::class);
    $router->get('/load-sheets/show', [LoadSheetController::class, 'show'])->middleware(Authenticate::class);
    $router->post('/load-sheets', [LoadSheetController::class, 'store'])->middleware(Authenticate::class);
    $router->post('/load-sheets/cancel', [LoadSheetController::class, 'cancel'])->middleware(Authenticate::class);

    // Shipper advice
    $router->get('/shipments/advice', [ShipperAdviceController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/shipments/advice/show', [ShipperAdviceController::class, 'show'])->middleware(Authenticate::class);
    $router->post('/shipments/advice/sync', [ShipperAdviceController::class, 'sync'])->middleware(Authenticate::class);
    $router->post('/shipments/advice/respond', [ShipperAdviceController::class, 'respond'])->middleware(Authenticate::class);
};
