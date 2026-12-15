# Источники, версии и правила проверки

## Железное правило

- Утверждение об API/синтаксисе/версии/флаге/поведении — только с первоисточником, открытым в этой сессии; в ответе — ссылка.
- Память — не источник. Если страницу не удалось открыть, пиши «⚠️ Не проверено» и дай команду/ссылку, чем это проверить.
- Код в ответе — скомпилированный или честно помеченный как непроверенный.
- Версия важнее «latest»: для ответа по проекту смотри его `Cargo.toml`/`Cargo.lock`; для общего ответа — актуальный стабильный релиз на дату ответа.
- Не ссылайся на главы/страницы, которых не видел. Канонические корни ниже можно цитировать, если URL отвечает; конкретные главы/якоря — только проверенные.

## Иерархия источников

1. Официальная документация языка/стандартной библиотеки/книг Rust.
2. docs.rs нужной версии крейта; официальная книга/руководство проекта; официальные примеры в его репозитории.
3. RFC/Spec/официальные release notes и changelog — для поведения и изменений.
4. Качественные обучающие материалы (Rust Book, Rust by Example, Rustlings, книги вроде «Rust Atomics and Locks») — как объяснение, но API сверяй со std/docs.rs.
5. Статьи/ответы на форумах — только как подсказка, не как доказательство.

## Канонические страницы

### Rust
- The Rust Programming Language: https://doc.rust-lang.org/book/
- Rust by Example: https://doc.rust-lang.org/rust-by-example/
- Standard library: https://doc.rust-lang.org/std/
- The Rust Reference: https://doc.rust-lang.org/reference/
- The Rustonomicon: https://doc.rust-lang.org/nomicon/
- The Cargo Book: https://doc.rust-lang.org/cargo/
- Edition Guide: https://doc.rust-lang.org/edition-guide/
- rustc book: https://doc.rust-lang.org/rustc/
- Коды ошибок: https://doc.rust-lang.org/error_codes/
- Rustlings: https://rustlings.rust-lang.org/ ; https://github.com/rust-lang/rustlings
- Playground: https://play.rust-lang.org/
- rust-analyzer: https://rust-analyzer.github.io/
- API Guidelines: https://rust-lang.github.io/api-guidelines/
- Clippy: https://rust-lang.github.io/rust-clippy/master/
- Miri: https://github.com/rust-lang/miri
- Async Book: https://rust-lang.github.io/async-book/
- Rust and WebAssembly: https://rustwasm.github.io/docs/book/
- Rust Atomics and Locks: https://marabos.nl/atomics/

### Backend
- Axum: https://docs.rs/axum/latest/axum/ ; примеры: https://github.com/tokio-rs/axum/tree/main/examples
- Actix Web: https://actix.rs/docs/
- Rocket: https://rocket.rs/guide/
- Tokio: https://tokio.rs/tokio/tutorial
- Tower: https://docs.rs/tower/latest/tower/ ; Tower-HTTP: https://docs.rs/tower-http/latest/tower_http/
- Serde: https://serde.rs/

### GUI/web
- Leptos: https://book.leptos.dev/ ; https://docs.rs/leptos/0.8.23/leptos/
- Dioxus 0.7: https://dioxuslabs.com/learn/0.7/
- Tauri v2: https://v2.tauri.app/ ; https://v2.tauri.app/develop/calling-rust/
- egui: https://docs.rs/egui/latest/egui/ ; Iced: https://docs.rs/iced/latest/iced/ ; Slint: https://docs.rs/slint/latest/slint/

### БД
- SQLx: https://docs.rs/sqlx/0.9.1/sqlx/ ; офлайн-режим: https://docs.rs/sqlx/latest/sqlx/#offline-mode
- Diesel: https://diesel.rs/guides/ ; https://docs.rs/diesel/2.4.1/diesel/
- SeaORM: https://www.sea-ql.org/SeaORM/ ; https://docs.rs/sea-orm/2.0.4/sea_orm/
- rusqlite: https://docs.rs/rusqlite/latest/rusqlite/
- SQLite: https://www.sqlite.org/docs.html ; PostgreSQL: https://www.postgresql.org/docs/current/

### Embedded
- Embedded Rust Book: https://docs.rust-embedded.org/book/
- embedded-hal: https://docs.rs/embedded-hal/latest/embedded_hal/
- Embassy: https://embassy.dev/book/
- RTIC: https://rtic.rs/2/
- esp-rs: https://docs.esp-rs.org/book/ ; esp-hal: https://docs.rs/esp-hal/latest/esp_hal/
- STM32: https://github.com/stm32-rs/stm32f4xx-hal ; https://github.com/stm32-rs/stm32f1xx-hal
- probe-rs: https://probe.rs/ ; defmt: https://defmt.ferrous-systems.com/

### Безопасность
- OWASP Cheat Sheet Series: https://cheatsheetseries.owasp.org/

## Проверка версий

В проекте:
- `rustc --version`, `cargo --version`
- `Cargo.toml`: `rust-version`, `edition`, зависимости; `Cargo.lock` — реальные версии
- `cargo tree -i <crate>` — кто и какую версию тянет
- `cargo metadata` — полный граф зависимостей

Актуальные версии:
- `cargo search <crate> --limit 1`
- crates.io API: `curl -s -A "dsh-rust-teacher/1.0" https://crates.io/api/v1/crates/<crate>`; смотри `crate.max_stable_version`/`max_version`, а также `rust_version`/`edition` у версии (схему ответа проверь).
- Rust releases: https://github.com/rust-lang/rust/releases

Не подавай pre-release как стабильный: в таблице ниже pre-release отмечены.

## Проверка кода

- Одиночный пример: `scripts/verify-snippet.sh file.rs` (по умолчанию `cargo check`, edition 2024), `--run` для запуска, `--test`/`--lib` для библиотеки/тестов, `--dep name=version` для зависимостей.
- Проект из нескольких файлов: временный каталог `cargo new`, `Cargo.toml`, `src/`, `cargo check`/`cargo test`/`cargo run`.
- Embedded: `rustup target add <triple>`, `cargo check --target <triple>`; на железе — отдельно, с пометкой, что запуск не проверялся.
- Показывай реальный вывод (или его ключевую часть) и реальные ошибки компилятора, не пересказывай их «по памяти» как точную цитату.

## Базовые версии (проверено 2026-12-15)

| Технология | Актуальная стабильная | Примечание |
|---|---|---|
| Rust | 1.100.1 | локальный `rustc --version` = 1.100.1; edition 2024 доступно, проверяй совместимость графа зависимостей |
| Axum | 0.8.9 | путь-параметр `/{id}` |
| Actix Web | 4.23.1 | |
| Rocket | 0.5.4 | |
| Tokio | 1.54.2 | |
| Tower-HTTP | 0.7.1 | |
| Leptos | 0.8.23 | pre-release: 0.9.0-rc2 |
| Dioxus | 0.7.10 | pre-release: 0.8.0-alpha.4 |
| Tauri | 2.13.1 | |
| egui | 0.38.1 | |
| Iced | 0.14.0 | |
| Slint | 1.19.1 | |
| SQLx | 0.9.1 | MSRV 1.94 — если toolchain старше, пиновать 0.8.6 |
| Diesel | 2.4.1 | |
| SeaORM | 2.0.4 | |
| PostgreSQL | 19.0 | поддерживаемые мажоры 15–19 |
| SQLite | 3.55.0 | |
| embassy-executor | 0.10.0 | |
| esp-hal | 1.3.0 | |
| stm32f4xx-hal | 0.23.0 | |
| RTIC | 2.4.0 | |
| cortex-m | 0.7.10 | |

Версии проверены по crates.io на 2026-12-15 (часть — по обновлению `rust-fullstack-elite` за ту же дату). Перед ответом перепроверь через crates.io/`cargo search`; версии меняются.

## Как оформлять цитаты

- В конце раздела/ответа: «Источники:» + список ссылок; у каждой — что именно она подтверждает и версия, если важно.
- Пример: «Axum 0.8 использует параметры пути вида `/{id}` ([Axum 0.8.9 docs](https://docs.rs/axum/0.8.9/axum/)).»
- Для crate API — version-pinned docs.rs, для языка — doc.rust-lang.org, для проекта — официальная книга/репозиторий.
- Нет ссылки — нет утверждения: переформулируй как «не проверено» или убери.
