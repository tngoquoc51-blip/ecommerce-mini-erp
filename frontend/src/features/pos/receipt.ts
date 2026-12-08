import { dateTime, money } from '../../lib/format'
import { METHOD_LABEL } from './constants'
import type { PosOrderDetail } from './types'

const esc = (s: unknown) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** Hóa đơn khổ K80 (80mm). Dùng chung cho xem trước (iframe) và in. */
export function buildReceiptHtml(o: PosOrderDetail, earnPoints: number): string {
    const rows = o.items
        .map((i) => {
            const name = i.variant?.product?.name ? `${i.variant.product.name} – ${i.variant?.name ?? ''}` : (i.variant?.name ?? '')
            const price = i.qty > 0 ? i.line_total / i.qty : i.unit_price
            return `<tr><td colspan="3" class="n">${esc(name)}</td></tr>
<tr><td>${esc(i.qty)} × ${money(price)}</td><td></td><td class="r">${money(i.line_total)}</td></tr>`
        })
        .join('')

    const line = (label: string, value: string, cls = '') => `<tr class="${cls}"><td colspan="2">${label}</td><td class="r">${value}</td></tr>`
    const sums = [
        line('Tạm tính', money(o.subtotal)),
        o.discount > 0 ? line('Giảm giá', '-' + money(o.discount)) : '',
        o.voucher_code ? line(`Voucher ${esc(o.voucher_code)}`, '-' + money(o.voucher_discount)) : '',
        o.points_used > 0 ? line(`Dùng ${o.points_used} điểm`, '-' + money(o.points_discount)) : '',
        line('TỔNG CỘNG', money(o.total), 'big'),
    ].join('')

    const pays = o.payments
        .map((p) => line(esc(METHOD_LABEL[p.method] ?? p.method), money(p.amount)))
        .join('')

    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.code)}</title><style>
@page{size:80mm auto;margin:0}
*{box-sizing:border-box}
body{width:72mm;margin:0 auto;padding:4mm 0;font:12px/1.4 'Courier New',ui-monospace,monospace;color:#111}
h1{font-size:15px;margin:0;text-align:center}
.c{text-align:center}.r{text-align:right;white-space:nowrap}.n{font-weight:700;padding-top:3px}
table{width:100%;border-collapse:collapse}
hr{border:0;border-top:1px dashed #777;margin:6px 0}
.big td{font-size:15px;font-weight:700;padding-top:4px}
.muted{color:#555}
</style></head><body>
<h1>${esc(o.branch?.name ?? 'Mini ERP')}</h1>
<div class="c muted">${esc(o.branch?.address ?? '')}${o.branch?.phone ? '<br>ĐT: ' + esc(o.branch.phone) : ''}</div>
<hr>
<div class="c"><b>HÓA ĐƠN BÁN HÀNG</b></div>
<div>Số: ${esc(o.code)}</div>
<div>Ngày: ${esc(dateTime(o.created_at))}</div>
<div>Thu ngân: ${esc(o.creator?.name ?? '')}</div>
${o.customer ? `<div>Khách: ${esc(o.customer.name)}${o.customer.phone ? ' – ' + esc(o.customer.phone) : ''}</div>` : ''}
<hr>
<table>${rows}</table>
<hr>
<table>${sums}</table>
<hr>
<table>${pays}${o.change_amount > 0 ? line('Tiền thối', money(o.change_amount)) : ''}</table>
${earnPoints > 0 ? `<hr><div class="c">Bạn vừa tích lũy +${earnPoints} điểm</div>` : ''}
${o.note ? `<div class="muted">Ghi chú: ${esc(o.note)}</div>` : ''}
<hr>
<div class="c">Cảm ơn quý khách – Hẹn gặp lại!</div>
<div class="c muted">Đổi trả trong thời gian quy định, kèm hóa đơn.</div>
</body></html>`
}

/** In bằng iframe ẩn: không bị chặn popup, không rời khỏi màn hình bán hàng. */
export function printHtml(html: string) {
    const frame = document.createElement('iframe')
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
    document.body.appendChild(frame)
    const doc = frame.contentWindow?.document
    if (!doc) return
    doc.open()
    doc.write(html)
    doc.close()
    window.setTimeout(() => {
        frame.contentWindow?.focus()
        frame.contentWindow?.print()
        window.setTimeout(() => frame.remove(), 2000)
    }, 250)
}