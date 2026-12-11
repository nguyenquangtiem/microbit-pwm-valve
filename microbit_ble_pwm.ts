// =====================================================================
// BBC micro:bit V1.5 — Bluetooth UART PWM Controller (Pin P0)
// HƯỚNG DẪN CÀI ĐẶT TRONG MAKECODE (https://makecode.microbit.org/):
// 1. Bấm biểu tượng Bánh răng (Settings) -> Extensions -> tìm và thêm "bluetooth"
//    (chấp nhận gỡ "radio" khi MakeCode hỏi).
// 2. Bấm Bánh răng -> Project Settings -> bật "No Pairing Required:
//    Anyone can connect via Bluetooth".
// 3. Chuyển sang tab JavaScript, dán toàn bộ code này -> bấm Download nạp .hex.
// =====================================================================

let freqHz = 900
let dutyX10 = 0 // 0..1000 tương ứng 0.0%..100.0%

function applyPwm() {
    let periodUs = Math.round(1000000 / freqHz)
    let pwmVal = Math.round(dutyX10 * 1023 / 1000)
    pins.analogWritePin(AnalogPin.P0, pwmVal)
    pins.analogSetPeriod(AnalogPin.P0, periodUs)
    led.plotBarGraph(dutyX10, 1000)
}

// Khởi động an toàn: đóng van (0%), 900 Hz, bật Bluetooth UART
applyPwm()
bluetooth.startUartService()
basic.showString("B")

bluetooth.onBluetoothConnected(function () {
    basic.showIcon(IconNames.Yes)
    basic.pause(300)
    applyPwm()
})

bluetooth.onBluetoothDisconnected(function () {
    // An toàn: tự đóng van về 0% khi mất kết nối Bluetooth
    dutyX10 = 0
    applyPwm()
    basic.showIcon(IconNames.No)
})

// Nhận lệnh từ Web App qua Bluetooth UART:
// - "STOP\n"            -> Đóng van về 0%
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
