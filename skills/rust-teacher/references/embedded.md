# Embedded Rust: STM32 и ESP32

## Две среды исполнения

- **Bare-metal (`no_std`)**: нет ОС и стандартной библиотеки; обычно нет аллокатора → `heapless::Vec`, `heapless::String`, статические буферы, никаких `String`/`Vec` без `alloc`. Нужны паник-хендлер и точка входа (`#[entry]`/`#[main]` из соответствующего HAL), linker script (`memory.x`), целевой target.
- **С ОС/стандартной библиотекой**: ESP32 можно программировать через ESP-IDF (`esp-idf-hal`, `esp-idf-svc`) с `std`; это проще для сетевых приложений, но тяжелее и дальше от «чистого embedded».

Хост и целевая плата — разные архитектуры: `cargo check` на хосте ничего не доказывает про устройство. Проверяй `cargo check --target <triple>`; запуск — только на железе (или в эмуляторе, если он есть).

## Инструменты и рабочий цикл

1. Установи target и toolchain под чип (для Xtensa-чипов ESP32 может понадобиться отдельный toolchain — сверься с книгой esp-rs; RISC-V-чипы используют обычный rustup target).
2. Проект-шаблон: обычно `cargo generate` с официальным шаблоном esp-rs/stm32; проверь актуальный шаблон и его документацию.
3. Прошивка и отладка: `probe-rs` (`cargo flash`/`cargo run` с runner в `.cargo/config.toml`), `espflash`/`cargo-espflash`; смотреть логи — RTT/`defmt` (STM32) или последовательный порт (ESP32).
4. Логирование: `defmt` + `defmt-rtt` + `panic-probe`/`panic-halt`; для ESP — `esp-println`/`defmt` (сверь пример).
5. Каждый новый пример: сначала компиляция под target, затем прошивка и реальная проверка. В ответе разделяй «компилируется» и «проверено на плате».

## STM32

- Крейты: конкретный HAL (`stm32f4xx-hal`, `stm32f1xx-hal` и т. п.), `cortex-m`, `cortex-m-rt`, `embedded-hal` 1.0; альтернативы — `embassy-stm32`, `rtic` + PAC (`stm32f4` и др.).
- Точка входа: `#![no_std]`, `#![no_main]`, `use cortex_m_rt::entry;` (или `embassy_stm32::main`); `let dp = pac::Peripherals::take().unwrap();` — периферия выдаётся один раз.
- Настройка: тактирование (RCC), конфигурация пинов, альтернативные функции, таймеры/задержки; задержка без блокировки — таймер/async.
- Прерывания: обработчик в `#[interrupt]`, общие данные — `Mutex<RefCell<...>>` + `critical-section` (или RTIC/Embassy). Не деля `static mut` без синхронизации.
- Память: `memory.x` и linker script; `build.rs` копирует `memory.x` (проверь шаблон HAL); атрибут `#[link_section]` — только если понимаешь.
- Типичные ошибки: target с неверным ABI (например, hard-float vs soft-float); забыт `target` в `.cargo/config.toml`; плата не определяется (USB/udev, ST-Link, BOOT-пины); паника без хендлера; нет тактирования; перепутаны пины/таймеры; попытка использовать `std`.

## ESP32

- **esp-hal 1.x** (`no_std`): выбери конкретный чип фичей (`esp32`, `esp32c3`, `esp32s3`, …) и соответствующий target; асинхронность — через `embassy-executor` + async API esp-hal (сверь пример под свою версию).
- **esp-idf-hal/esp-idf-svc** (`std`): поверх ESP-IDF; Wi-Fi, HTTP, файлы — проще; требует установленного ESP-IDF/toolchain (см. книгу esp-rs).
- Wi-Fi/BLE: в новых версиях вынесены в отдельные крейты (например, `esp-radio`/соответствующие примеры); не называй старый крейт без проверки в доках твоей версии.
- Прошивка: `cargo espflash flash` (или `espflash flash`), затем `cargo espflash monitor`/`espflash monitor`; либо `cargo run` с runner. Режим загрузки (BOOT + EN), права на USB (udev) на Linux.
- Типичные ошибки: не выбран чип/фича; неверный target; неверный toolchain для Xtensa; не настроены partitions/NVS (ESP-IDF); блокирующая задержка вместо таймера; Wi-Fi-стек не запущен; не учтено питание.

## Embassy и RTIC

- **Embassy**: async/await на bare-metal, один или несколько executor'ов, таймеры и async-драйверы, без аллокатора. Хорош, когда ученик уже понял `async` и хочет единый стиль.
- **RTIC**: статическая приоритетная многозадачность, ресурсы и задачи, проверяемые компилятором; доступ к ресурсам через `#[shared]`/`#[local]` и `lock`. Хорош для прерываний и детерминизма. Версия и синтаксис — по книге RTIC.
- Оба строятся поверх HAL/PAC; выбирай один по стилю проекта, не смешивай без причины.

## Как учить embedded

1. Первый успех — мигание LED и вывод в лог; убедись, что сборка/прошивка/монитор работают.
2. Кнопка: сначала polling, потом прерывание; объясни, почему polling плох и где нужен interrupt.
3. UART/`defmt`: лог — главный инструмент отладки; учи читать панику и backtrace.
4. Таймер/PWM/ADC/I2C/SPI — по одному периферийному блоку за раз; для датчиков сначала `embedded-hal`-драйвер, потом свой.
5. Только потом RTIC/Embassy и сеть.
6. `unsafe` — с `// SAFETY:` и объяснением инвариантов; для памяти/периферии докажи, почему адрес валиден.

## Источники

- Embedded Rust Book: https://docs.rust-embedded.org/book/ ; Discovery: https://docs.rust-embedded.org/discovery/
- embedded-hal: https://docs.rs/embedded-hal/latest/embedded_hal/ ; репозиторий: https://github.com/rust-embedded/embedded-hal
- Embassy book: https://embassy.dev/book/ ; docs: https://docs.rs/embassy-executor/latest/embassy_executor/
- RTIC book: https://rtic.rs/2/ ; docs: https://docs.rs/rtic/latest/rtic/
- esp-rs book: https://docs.esp-rs.org/book/ ; esp-hal docs: https://docs.rs/esp-hal/latest/esp_hal/ ; примеры: https://github.com/esp-rs/esp-hal/tree/main/examples
- STM32 HAL: https://github.com/stm32-rs/stm32f4xx-hal ; https://github.com/stm32-rs/stm32f1xx-hal ; https://docs.rs/stm32f4xx-hal/latest/stm32f4xx_hal/
- cortex-m: https://docs.rs/cortex-m/latest/cortex_m/ ; probe-rs: https://probe.rs/ ; defmt: https://defmt.ferrous-systems.com/
- Awesome Embedded Rust: https://github.com/rust-embedded/awesome-embedded-rust
