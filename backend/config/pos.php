<?php

/** Cấu hình nghiệp vụ POS. Đổi số ở đây, không cần sửa code. */
return [
    // Tích điểm: cứ mỗi 'earn_per' đồng thanh toán = 1 điểm; 1 điểm khi dùng = 'point_value' đồng.
    'earn_per' => 10000,
    'point_value' => 500,
    'max_redeem_percent' => 50,           // tối đa % hóa đơn được trả bằng điểm

    // Giảm giá tay: thu ngân bị giới hạn, quản lý/chủ chuỗi không giới hạn.
    'cashier_max_discount_percent' => 10,

    // Đổi trả
    'return_window_days' => 30,
    'cashier_max_refund' => 2000000,      // hoàn trên mức này cần quản lý

    // Hạng khách hàng theo tổng chi tiêu (VNĐ)
    'tiers' => [
        'standard' => 0,
        'silver' => 5000000,
        'gold' => 20000000,
        'platinum' => 50000000,
    ],

    // Tài khoản nhận chuyển khoản (để sinh mã QR VietQR). Để trống = ẩn QR.
    'bank' => [
        'id' => env('POS_BANK_ID', ''),               // ví dụ: vcb, mbbank, techcombank, 970436
        'account_no' => env('POS_BANK_ACCOUNT', ''),
        'account_name' => env('POS_BANK_NAME', ''),
    ],
];
