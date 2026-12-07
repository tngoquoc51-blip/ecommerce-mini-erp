<?php

namespace App\Modules\Inventory\Enums;

enum MovementType: string
{
    case PurchaseIn = 'PURCHASE_IN';          // nhập từ nhà cung cấp (GRN)
    case SaleOut = 'SALE_OUT';                // xuất bán
    case SaleReturnIn = 'SALE_RETURN_IN';     // khách trả hàng, nhập lại kho
    case TransferOut = 'TRANSFER_OUT';
    case TransferIn = 'TRANSFER_IN';
    case SupplierReturnOut = 'SUPPLIER_RETURN_OUT';
    case Adjust = 'ADJUST';                   // điều chỉnh sau kiểm kê
    case Reserve = 'RESERVE';                 // giữ chỗ cho đơn online
    case Release = 'RELEASE';                 // nhả giữ chỗ (hủy đơn)
}
