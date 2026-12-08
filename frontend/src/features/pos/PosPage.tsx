import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, errorMessage } from '../../lib/api'
import { money } from '../../lib/format'
import { Spinner } from '../../components/ui/Icons'
import { useToast } from '../../components/ui/Toast'
import type { Branch } from '../../types'
import { useAuth } from '../auth/AuthContext'
import { calcTotals, cartReducer, emptyCart, loadCart, saveCart } from './cart'
import CartPanel from './components/CartPanel'
import Confirm from './components/Confirm'
import CustomerModal from './components/CustomerModal'
import HeldModal from './components/HeldModal'
import HistoryModal from './components/HistoryModal'
import PaymentModal from './components/PaymentModal'
import ProductPanel from './components/ProductPanel'
import ReceiptModal from './components/ReceiptModal'
import ShiftGate from './components/ShiftGate'
import ShiftModal from './components/ShiftModal'
import ShortcutsModal from './components/ShortcutsModal'
import StockModal from './components/StockModal'
import TopBar from './components/TopBar'
import { pos } from './posApi'
import { PIcon } from './PosIcons'
import { beep } from './sound'
import type { CatalogItem, HeldOrder, PosConfig, PosOrderDetail, PosShift } from './types'

type Modal = null | 'customer' | 'payment' | 'held' | 'shift' | 'history' | 'shortcuts'

/**
 * Màn hình bán hàng tại quầy (toàn màn hình).
 * PosPage → chọn Splash / mở ca / Terminal. Terminal giữ toàn bộ trạng thái giỏ hàng.
 */
export default function PosPage() {
  const navigate = useNavigate()
  const shiftQ = useQuery({ queryKey: ['shift'], queryFn: pos.shift })
  const cfgQ = useQuery({ queryKey: ['pos-config'], queryFn: pos.config, staleTime: Infinity })
  const branchesQ = useQuery({ queryKey: ['branches'], queryFn: () => api.get<Branch[]>('/branches').then((r) => r.data) })

  if (shiftQ.isLoading || cfgQ.isLoading) {
    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-900 text-white">
          <div className="flex flex-col items-center gap-3"><Spinner className="h-8 w-8" /><p className="text-sm text-emerald-100/80">Đang khởi động máy bán hàng…</p></div>
        </div>
    )
  }

  if (shiftQ.isError || cfgQ.isError || !cfgQ.data) {
    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-100 p-6">
          <div className="max-w-md space-y-4 rounded-2xl bg-white p-8 text-center shadow-xl">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600"><PIcon name="alert" className="h-7 w-7" /></span>
            <h2 className="text-lg font-bold text-slate-800">Không kết nối được máy chủ</h2>
            <p className="text-sm text-slate-500">{errorMessage(shiftQ.error ?? cfgQ.error)}</p>
            <div className="flex justify-center gap-2">
              <button className="btn-outline" onClick={() => navigate('/app')}>Thoát</button>
              <button className="btn !bg-emerald-600 hover:!bg-emerald-500" onClick={() => { shiftQ.refetch(); cfgQ.refetch() }}>Thử lại</button>
            </div>
          </div>
        </div>
    )
  }

  if (!shiftQ.data) return <ShiftGate />

  const branchName = branchesQ.data?.find((b) => b.id === shiftQ.data!.branch_id)?.name ?? 'Chi nhánh'
  return <Terminal shift={shiftQ.data} cfg={cfgQ.data} branchName={branchName} />
}

function Terminal({ shift, cfg, branchName }: { shift: PosShift; cfg: PosConfig; branchName: string }) {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const branchId = shift.branch_id

  const [cart, dispatch] = useReducer(cartReducer, undefined, () => loadCart(user?.id ?? 0, branchId))
  const [modal, setModal] = useState<Modal>(null)
  const [stockItem, setStockItem] = useState<CatalogItem | null>(null)
  const [receipt, setReceipt] = useState<{ order: PosOrderDetail; earn: number } | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [recallTarget, setRecallTarget] = useState<HeldOrder | null>(null)
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const searchRef = useRef<HTMLInputElement>(null)

  const totals = useMemo(() => calcTotals(cart, cfg), [cart, cfg])
  const inCart = useMemo(() => Object.fromEntries(cart.lines.map((l) => [l.variantId, l.qty])), [cart.lines])

  const summary = useQuery({ queryKey: ['shift-summary'], queryFn: pos.shiftSummary, refetchInterval: 60_000 })
  const held = useQuery({ queryKey: ['pos-held', branchId], queryFn: () => pos.held(branchId) })

  // Lưu giỏ nháp để F5 / mất điện không mất đơn đang bán
  useEffect(() => saveCart(user?.id ?? 0, branchId, cart), [cart, user?.id, branchId])

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const anyOverlay = modal !== null || !!stockItem || !!receipt || confirmClear || !!recallTarget

  // Khi đóng cửa sổ → trả focus về ô quét mã để bán tiếp ngay
  useEffect(() => {
    if (!anyOverlay) window.setTimeout(() => searchRef.current?.focus(), 50)
  }, [anyOverlay])

  function addItem(item: CatalogItem) {
    const cur = inCart[item.variant_id] ?? 0
    if (item.available <= 0) {
      beep(false)
      toast.warning('Hết hàng', `${item.product_name} – ${item.variant_name} đã hết tại chi nhánh này.`)
      return
    }
    if (cur + 1 > item.available) {
      beep(false)
      toast.warning('Vượt tồn kho', `${item.product_name} chỉ còn ${item.available} sản phẩm.`)
      return
    }
    dispatch({ type: 'add', item })
    beep(true)
    searchRef.current?.focus()
  }

  const hold = useMutation({
    mutationFn: () =>
        pos.hold({
          branch_id: branchId,
          customer_id: cart.customer?.id ?? null,
          label: cart.customer?.name ?? `Đơn lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`,
          total: totals.total,
          payload: cart,
        }),
    onSuccess: () => {
      dispatch({ type: 'clear' })
      qc.invalidateQueries({ queryKey: ['pos-held'] })
      toast.info('Đã giữ đơn', 'Bấm “Đơn đang giữ” để gọi lại bất cứ lúc nào.')
    },
    onError: (e) => toast.error('Không giữ được đơn', errorMessage(e)),
  })

  function recall(h: HeldOrder) {
    if (cart.lines.length > 0) {
      setRecallTarget(h)
      return
    }
    doRecall(h)
  }

  function doRecall(h: HeldOrder) {
    dispatch({ type: 'load', state: { ...emptyCart, ...h.payload } })
    pos.dropHeld(h.id).finally(() => qc.invalidateQueries({ queryKey: ['pos-held'] }))
    setRecallTarget(null)
    setModal(null)
    toast.success('Đã gọi lại đơn', h.label ?? h.code)
  }

  function onPaid(order: PosOrderDetail) {
    dispatch({ type: 'clear' })
    setModal(null)
    setReceipt({ order, earn: order.customer ? Math.floor(order.total / cfg.earn_per) : 0 })
    for (const k of ['pos-catalog', 'shift-summary', 'pos-orders', 'pos-vouchers', 'pos-customers']) qc.invalidateQueries({ queryKey: [k] })
    beep(true)
    toast.success('Thanh toán thành công', `${order.code} · ${money(order.total)}`)
  }

  function requestPay() {
    if (cart.lines.length === 0) return toast.warning('Giỏ hàng trống', 'Hãy thêm sản phẩm trước khi thanh toán.')
    if (totals.overStock) return toast.warning('Vượt tồn kho', 'Giảm số lượng các dòng đang báo vượt tồn.')
    setModal('payment')
  }

  // Phím tắt (đăng ký lại mỗi lần render để luôn thấy state mới nhất)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!/^F(2|3|4|7|8|9|10)$/.test(e.key) || anyOverlay) return
      e.preventDefault()
      if (e.key === 'F2') searchRef.current?.focus()
      else if (e.key === 'F3') setModal('history')
      else if (e.key === 'F4') setModal('customer')
      else if (e.key === 'F7') cart.lines.length > 0 && setConfirmClear(true)
      else if (e.key === 'F8') requestPay()
      else if (e.key === 'F9') cart.lines.length > 0 && !hold.isPending && hold.mutate()
      else if (e.key === 'F10') setModal('shift')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen().catch(() => toast.info('Trình duyệt không cho phép toàn màn hình'))
  }

  return (
      <div className="fixed inset-0 z-40 flex flex-col bg-slate-100">
        <TopBar
            branchName={branchName}
            shift={shift}
            summary={summary.data}
            heldCount={held.data?.length ?? 0}
            fullscreen={fullscreen}
            onFullscreen={toggleFullscreen}
            onHeld={() => setModal('held')}
            onHistory={() => setModal('history')}
            onShift={() => setModal('shift')}
            onShortcuts={() => setModal('shortcuts')}
            onExit={() => navigate('/app')}
        />

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          <div className="flex min-h-[75vh] min-w-0 flex-1 lg:min-h-0">
            <ProductPanel branchId={branchId} inCart={inCart} searchRef={searchRef} onAdd={addItem} onStock={setStockItem} />
          </div>
          <CartPanel
              cart={cart}
              totals={totals}
              cfg={cfg}
              dispatch={dispatch}
              holding={hold.isPending}
              onCustomer={() => setModal('customer')}
              onPay={requestPay}
              onHold={() => hold.mutate()}
              onClear={() => setConfirmClear(true)}
          />
        </div>

        {modal === 'customer' && (
            <CustomerModal onClose={() => setModal(null)} onPick={(c) => { dispatch({ type: 'customer', customer: c }); setModal(null) }} />
        )}
        {modal === 'payment' && <PaymentModal cart={cart} totals={totals} cfg={cfg} branchId={branchId} onClose={() => setModal(null)} onDone={onPaid} />}
        {modal === 'held' && <HeldModal branchId={branchId} onRecall={recall} onClose={() => setModal(null)} />}
        {modal === 'shift' && (
            <ShiftModal
                onClose={() => setModal(null)}
                onClosed={() => {
                  saveCart(user?.id ?? 0, branchId, emptyCart)
                  qc.invalidateQueries({ queryKey: ['shift'] })
                }}
            />
        )}
        {modal === 'history' && (
            <HistoryModal
                branchId={branchId}
                earnPer={cfg.earn_per}
                returnWindowDays={cfg.return_window_days}
                onClose={() => setModal(null)}
                onReprint={(o) => setReceipt({ order: o, earn: o.customer ? Math.floor(o.total / cfg.earn_per) : 0 })}
            />
        )}
        {modal === 'shortcuts' && <ShortcutsModal onClose={() => setModal(null)} />}
        {stockItem && <StockModal item={stockItem} branchId={branchId} onClose={() => setStockItem(null)} />}
        {receipt && <ReceiptModal order={receipt.order} earnPoints={receipt.earn} onClose={() => setReceipt(null)} />}

        {confirmClear && (
            <Confirm danger title="Xóa toàn bộ giỏ hàng?" message="Tất cả sản phẩm, khách hàng và ưu đãi đang chọn sẽ bị bỏ." confirmLabel="Xóa giỏ"
                     onConfirm={() => { dispatch({ type: 'clear' }); setConfirmClear(false) }} onCancel={() => setConfirmClear(false)} />
        )}
        {recallTarget && (
            <Confirm title="Gọi lại đơn đang giữ?" message="Giỏ hàng hiện tại chưa thanh toán sẽ bị thay thế. Hãy giữ đơn hiện tại (F9) trước nếu cần giữ lại."
                     confirmLabel="Thay thế giỏ" onConfirm={() => doRecall(recallTarget)} onCancel={() => setRecallTarget(null)} />
        )}
      </div>
  )
}