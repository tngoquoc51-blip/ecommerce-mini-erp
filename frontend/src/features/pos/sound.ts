let ctx: AudioContext | null = null

/** Tiếng "bíp" ngắn khi thêm hàng / quét mã — phản hồi tức thì cho thu ngân. */
export function beep(ok = true) {
    try {
        ctx ??= new AudioContext()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = ok ? 1100 : 280
        gain.gain.setValueAtTime(0.06, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12)
        osc.connect(gain).connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.12)
    } catch {
        /* trình duyệt chặn âm thanh — bỏ qua */
    }
}