<?php

return [
    // Chi nhánh xuất hàng cho đơn từ web bán hàng
    'web_fulfill_branch_id' => (int) env('WEB_FULFILL_BRANCH_ID', 1),

    'ai_service_url' => env('AI_SERVICE_URL', 'http://127.0.0.1:8001'),
];
