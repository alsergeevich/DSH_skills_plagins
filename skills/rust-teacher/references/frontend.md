# GUI и web на Rust

## Что выбрать

| Цель | Технология | Заметка |
|---|---|---|
| Веб-приложение с SSR/гидратацией, SEO, fullstack | Leptos 0.8.x | сигналы, ресурсы, `#[server]`, `leptos_axum`, сборка через `cargo-leptos` |
| Desktop (и mobile) приложение с web-интерфейсом и Rust-backend | Tauri 2.x | webview + Rust; IPC-команды; permissions/capabilities |
| Кроссплатформенный Rust-UI (web/desktop/mobile), fullstack | Dioxus 0.7.x | компоненты, сигналы, `rsx!`, `dioxus::launch` |
| Инструмент/редактор с немедленным режимом (immediate mode) | egui/eframe 0.38.x | UI «каждый кадр», хорош для инструментов |
| Нативное приложение в стиле Elm | Iced 0.14.x | Message/update/view |
| Декларативный нативный UI | Slint 1.19.x | `.slint` + Rust-логика |

Правила: выбирай один UI-фреймворк на проект; не смешивай Leptos и Dioxus; версии и pre-release статус проверяй (Leptos 0.9 RC, Dioxus 0.8 alpha — не выдавать за стабильные).

## Leptos 0.8

Модель: компонент — функция, возвращающая view; реактивность через сигналы; асинхронные данные — `Resource`; действия пользователя — `Action`; серверные функции — `#[server]`; ожидание — `Suspense`/`Transition`; SSR + hydration на клиенте. Роутинг — `leptos_router`.

Учи по шагам:
1. CSR-«hello» без сервера: понять сигналы и `view!`.
2. Форма + список: `signal()`, `RwSignal`, события, условный рендер (`Show`).
3. Асинхронный запрос: `Resource` + `Suspense` + обработка ошибок/загрузки.
4. SSR + гидратация: `cargo-leptos`, серверный и клиентский бандлы; код с секретами/БД — только на сервере.
5. `#[server]` и вызов с клиента (аргументы и результат должны быть сериализуемы).
6. Роутинг и layout.

Частые ошибки: клиентский код тянет серверные зависимости; тип не сериализуется для `#[server]`; гидратация не совпадает с SSR (разный вывод); сигналы копируются в замыкания (сигналы — `Copy`-хендлы, но проверяй версию API); забыт `cargo-leptos`.

## Dioxus 0.7

Модель: `#[component]`, `use_signal`, `rsx!`, `dioxus::launch`; платформы (desktop/web/mobile/fullstack) включаются фичами; ассеты — `asset!`; серверные функции — по документации выбранной платформы.

Шаги: компонент и состояние → события и список → асинхронность (`use_resource`/`use_future` — сверь имя в версии) → навигация (`dioxus-router`) → сборка под платформу.

Частые ошибки: неправильные фичи/цели сборки; синхронный блокирующий код в UI; ожидание, что desktop/web API одинаковы (файлы, окна, разрешения различаются); не проверена версия 0.7 vs 0.8.

## Tauri 2

Архитектура: Rust-процесс (бэкенд, доступ к ОС) + webview с фронтендом (HTML/JS или Leptos/Svelte/etc.). Общение — IPC.

- Команда: `#[tauri::command] async fn greet(name: &str) -> Result<String, String>`; регистрация через `tauri::generate_handler![greet]` в `Builder::invoke_handler`; вызов из JS через `invoke("greet", { name })`.
- Возврат ошибок: `Result` с сериализуемой ошибкой; не роняй процесс.
- Состояние: `Builder::manage(AppState)` + `tauri::State<'_, AppState>` в команде; `Arc<Mutex<...>>` для изменяемого состояния, не держи lock через `.await`.
- События: emit/listen для push от Rust к фронтенду.
- Безопасность v2: permissions/capabilities в `src-tauri/capabilities/*.json`; давай только нужные разрешения; валидируй вход; CSP; не выставляй `shell`/`fs` вслепую; обновления подписывай.
- Сборка: `cargo tauri dev`/`build` (или `npm run tauri ...`); проверь, что dev-url и `frontendDist` настроены.

Частые ошибки: команда не зарегистрирована; ошибка «not allowed» из-за capability; async-команда блокирует UI не там, где думали; пути к файлам через API Tauri, а не «просто `std::fs`» с относительными путями; разные webview на Linux/macOS/Windows.

## egui, Iced, Slint — кратко

- **egui/eframe**: UI рисуется каждый кадр; состояние в `App`; подходит для редакторов/инструментов. Понять `CentralPanel`, `ui.horizontal`, `ui.button`, `impl eframe::App`.
- **Iced**: Elm-архитектура: `Message`, `update`, `view`, `Task` для асинхронности.
- **Slint**: UI в `.slint`, колбэки/свойства, связывание с Rust; хорош для встраиваемых и десктопных интерфейсов.
- Для любого: сначала «hello window», потом ввод и состояние, потом асинхронные данные, потом сохранение.

## WebAssembly (если нужен голый WASM)

`wasm-bindgen` + `wasm-pack` + `web-sys`; сборка под `wasm32-unknown-unknown`; в WASM нет файловой системы/потоков как в нативе (браузерные ограничения). Для веб-приложения на Rust обычно проще Leptos/Dioxus, чем ручной wasm-bindgen, но для виджетов/библиотек ручной путь уместен.

## Источники

- Leptos book: https://book.leptos.dev/ ; docs: https://docs.rs/leptos/0.8.23/leptos/ ; примеры: https://github.com/leptos-rs/leptos/tree/main/examples
- Dioxus 0.7: https://dioxuslabs.com/learn/0.7/ ; docs: https://docs.rs/dioxus/latest/dioxus/ ; примеры: https://github.com/DioxusLabs/dioxus/tree/main/examples
- Tauri v2: https://v2.tauri.app/ ; вызов Rust: https://v2.tauri.app/develop/calling-rust/ ; docs: https://docs.rs/tauri/2/
- egui: https://docs.rs/egui/latest/egui/ ; Iced: https://docs.rs/iced/latest/iced/ ; Slint: https://docs.rs/slint/latest/slint/
- Rust and WebAssembly book: https://rustwasm.github.io/docs/book/
