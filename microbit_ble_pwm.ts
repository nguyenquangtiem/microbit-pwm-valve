// =====================================================================
// BBC micro:bit V1.5 — Bluetooth UART PWM Controller (Pin P0) — v2 Stable BLE
// HƯỚNG DẪN CÀI ĐẶT TRONG MAKECODE (https://makecode.microbit.org/):
// 1. Bánh răng (Settings) -> Extensions -> tìm và thêm "bluetooth"
//    (chấp nhận gỡ "radio" khi MakeCode hỏi).
// 2. Bánh răng -> Project Settings -> bật "No Pairing Required:
//    Anyone can connect via Bluetooth".
// 3. Chuyển sang tab JavaScript, dán toàn bộ code này -> Download nạp .hex.
// =====================================================================

let freqHz = 900
let lastFreqHz = 0
let dutyX10 = 0      // 0..1000 tương ứng 0.0%..100.0%
let lastLedStep = -1

function applyPwm() {
    let pwmVal = Math.round(dutyX10 * 1023 / 1000)
    pins.analogWritePin(AnalogPin.P0, pwmVal)

    // Chỉ cập nhật lại chu kỳ PWM khi tần số thực sự thay đổi
    // (tránh reset bộ định thời liên tục gây xung đột ngắt BLE trên V1.5)
    if (freqHz != lastFreqHz) {
        let periodUs = Math.round(1000000 / freqHz)
        pins.analogSetPeriod(AnalogPin.P0, periodUs)
        lastFreqHz = freqHz
    }

    // Chỉ vẽ lại LED Matrix khi mức hiển thị thay đổi đáng kể (25 bậc)
    let ledStep = Math.round(dutyX10 / 40)
    if (ledStep != lastLedStep) {
        led.plotBarGraph(dutyX10, 1000)
        lastLedStep = ledStep
    }
}

// Khởi động: tăng công suất phát BLE lên mức tối đa (7 = +4 dBm)
bluetooth.setTransmitPower(7)
bluetooth.startUartService()
applyPwm()
basic.showString("B")

bluetooth.onBluetoothConnected(function () {
    // Không dùng basic.pause() trong callback BLE để tránh nghẽn V1.5
    lastLedStep = -1
    applyPwm()
})

bluetooth.onBluetoothDisconnected(function () {
    // An toàn: tự đóng van về 0% khi mất kết nối Bluetooth
    dutyX10 = 0
    lastLedStep = -1
    applyPwm()
    basic.showIcon(IconNames.No)
})

// Nhận lệnh từ Web App qua Bluetooth UART:
// - "STOP\n"              -> Đóng van về 0%
// - "S:<freq>,<duty10>\n" -> Đặt tần số (50..5000 Hz) và Duty (0..1000 = 0.0..100.0%)
bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    let line = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))

    if (line.indexOf("STOP") >= 0) {
        dutyX10 = 0
        applyPwm()
        bluetooth.uartWriteLine("OK:" + freqHz + "," + dutyX10)
        return
    }

    if (line.substr(0, 2) == "S:") {
        let parts = line.substr(2).split(",")
        if (parts.length >= 2) {
            let newFreq = parseInt(parts[0])
            let newDuty = parseInt(parts[1])

            if (newFreq > 0 && newDuty >= 0) {
                freqHz = Math.constrain(newFreq, 50, 5000)
                dutyX10 = Math.constrain(newDuty, 0, 1000)
                applyPwm()
                bluetooth.uartWriteLine("OK:" + freqHz + "," + dutyX10)
            }
        }
    }
})

// Nút A+B trên bo: đóng van khẩn cấp về 0%
input.onButtonPressed(Button.AB, function () {
    dutyX10 = 0
    applyPwm()
    bluetooth.uartWriteLine("OK:" + freqHz + "," + dutyX10)
})
