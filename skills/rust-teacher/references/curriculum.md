# Учебный маршрут Rust: от нуля до своей области

Это карта, а не сценарий на один ответ. Сначала выясни цель и опыт, затем веди по одному этапу. Критерий готовности этапа — ученик выполняет пункты раздела «Умею» без подсказок. Не переходи дальше, пока критерий не выполнен; если не выполнен — вернись к концепту с другим примером.

## Диагностика старта

Задай не больше двух вопросов:
1. Что хочется собрать в итоге (CLI, API, сайт, desktop, микроконтроллер)?
2. Есть ли опыт в программировании (какой язык) или Rust — первый?

Если ответов нет — исходи из «полный новичок, хочет понимать язык и писать небольшие программы» и скажи об этом.

## Этап 0. Окружение и первые команды

Темы: rustup и установка, `rustc`, `cargo`, редактор + rust-analyzer, Rust Playground, `cargo new`, `cargo run`, `cargo check`, `cargo test`, `cargo fmt`, `cargo clippy`, чтение ошибок компилятора и `rustc --explain`.

Умею: сам создаю и запускаю проект, читаю сообщение об ошибке и открываю нужную страницу документации.

Первый мини-проект: консольная программа «привет, мир» и вычисление чего-то простого (например, суммы чисел из аргументов).

Источники:
- Rust Book, гл. 1: https://doc.rust-lang.org/book/ch01-00-getting-started.html
- Установка Rust: https://www.rust-lang.org/tools/install
- The Cargo Book: https://doc.rust-lang.org/cargo/
- rust-analyzer: https://rust-analyzer.github.io/
- Rust Playground: https://play.rust-lang.org/
- Коды ошибок rustc: https://doc.rust-lang.org/error_codes/
- Rustlings (упражнения): https://rustlings.rust-lang.org/

## Этап 1. Основы языка

Темы: переменные и `mut`, скалярные и составные типы, строки `String`/`&str`, функции, управляющие конструкции, циклы, коллекции `Vec`, `String`, `HashMap`, базовые `Option`/`Result`, чтение ввода.

Умею: пишу программы на 50–150 строк с функциями, ветвлениями, циклами и коллекциями; объясняю, чем `String` отличается от `&str`.

Проект: консольная игра «угадай число» (Rust Book, гл. 2) или калькулятор.

Источники:
- Book, гл. 2: https://doc.rust-lang.org/book/ch02-00-guessing-game-tutorial.html
- Book, гл. 3: https://doc.rust-lang.org/book/ch03-00-common-programming-concepts.html
- Book, гл. 8: https://doc.rust-lang.org/book/ch08-00-common-collections.html
- Rust by Example: https://doc.rust-lang.org/rust-by-example/

## Этап 2. Структуры данных и абстракции

Темы: `struct`, `enum`, `match`, `Option`/`Result` как enum, методы (`impl`), модули и видимость, `pub`, `use`, коллекции (`Vec`, `String`, `HashMap`, `BTreeMap`, `HashSet`), обобщения (generics), типажи (traits), `impl Trait`, замыкания, итераторы и основные адаптеры.

Умею: проектирую тип для предметной области, разбираю его через `match`, реализую типаж, пишу цепочки `map/filter/collect`.

Проект: CLI-заметки (добавить/список/поиск) с хранением в `HashMap` или простом файле.

Источники:
- Book, гл. 5: https://doc.rust-lang.org/book/ch05-00-structs.html
- Book, гл. 6: https://doc.rust-lang.org/book/ch06-00-enums.html
- Book, гл. 7: https://doc.rust-lang.org/book/ch07-00-managing-growing-projects-with-packages-crates-and-modules.html
- Book, гл. 10: https://doc.rust-lang.org/book/ch10-00-generics.html
- Book, гл. 13: https://doc.rust-lang.org/book/ch13-00-functional-features.html

## Этап 3. Владение, заимствование, lifetimes

Темы: правила владения, move, `Copy`, `clone`, `&T` и `&mut T`, правила заимствования, срезы, `String`/`Vec` vs срезы, lifetimes (элизия, аннотации в функциях и структурах, `'static`), умные указатели (`Box`, `Rc`, `Arc`, `RefCell`, `Mutex`), `Send`/`Sync` на уровне понимания.

Умею: объясняю, почему код не компилируется (move/borrow), выбираю между владением, заимствованием, `clone` и `Rc/Arc`; пишу структуру с lifetime-полем.

Проект: текстовый анализатор (частота слов, топ-N) с функциями, принимающими срезы, и выводом статистики.

Источники:
- Book, гл. 4: https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html
- Book, гл. 4.1: https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
- Book, гл. 4.2: https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html
- Book, гл. 4.3: https://doc.rust-lang.org/book/ch04-03-slices.html
- Book, гл. 10.3: https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html
- Book, гл. 15: https://doc.rust-lang.org/book/ch15-00-smart-pointers.html
- The Rustonomicon: https://doc.rust-lang.org/nomicon/
- The Rust Reference: https://doc.rust-lang.org/reference/

## Этап 4. Ошибки, тесты, API

Темы: `Option`/`Result`, `?`, `From` и преобразования ошибок, свои типы ошибок, `thiserror` в библиотеках и `anyhow` на границе приложения, `unwrap`/`expect` и когда они уместны, `panic!`, модульные и интеграционные тесты, документация.

Умею: проектирую ошибки так, чтобы у функций был честный возвращаемый тип; пишу тесты на успех и на ошибку; не роняю программу на ожидаемых ошибках.

Проект: библиотека с публичным API + CLI, покрытая тестами.

Источники:
- Book, гл. 9: https://doc.rust-lang.org/book/ch09-00-error-handling.html
- Book, гл. 9.2: https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html
- Book, гл. 11: https://doc.rust-lang.org/book/ch11-00-testing.html
- `thiserror`: https://docs.rs/thiserror/latest/thiserror/
- `anyhow`: https://docs.rs/anyhow/latest/anyhow/
- Rust API Guidelines: https://rust-lang.github.io/api-guidelines/

## Этап 5. Cargo и проект

Темы: зависимости и семвер, `Cargo.toml`/`Cargo.lock`, фичи, workspace, `build.rs`, профили, `cargo doc`, `cargo clippy`, `cargo fmt`, MSRV.

Умею: разбиваю проект на крейты workspace, включаю фичи, объясняю разницу между `cargo check` и `cargo build --release`, поддерживаю чистоту `clippy`.

Источник: The Cargo Book — https://doc.rust-lang.org/cargo/

## Этап 6. Конкурентность и async

Темы: потоки, каналы (`mpsc`), разделяемое состояние (`Arc<Mutex<T>>`, `RwLock`), `Send`/`Sync`, атомики (обзор), async/await, `Future`, runtime (Tokio), `tokio::spawn`, `join!`, `select!`, таймауты, отмена, `spawn_blocking`, запрет блокировки рантайма.

Умею: объясняю разницу между параллелизмом и конкурентностью; пишу асинхронный сервер/клиент на Tokio с ограничением времени; не блокирую рантайм.

Проект: параллельный загрузчик или чат-сервер (TCP) с таймаутами.

Источники:
- Book, гл. 16: https://doc.rust-lang.org/book/ch16-00-concurrency.html
- Book, гл. 17: https://doc.rust-lang.org/book/ch17-00-async-await.html
- Tokio tutorial: https://tokio.rs/tokio/tutorial
- Async Book: https://rust-lang.github.io/async-book/
- Rust Atomics and Locks (Mara Bos, бесплатная книга): https://marabos.nl/atomics/

## Этап 7. Область специализации

Выбери одну ветку по цели ученика и углубляйся в ней:

- **Backend** — Axum/Tokio или Actix Web/Rocket; HTTP, JSON, состояние, ошибки, middleware, БД. Читай `references/backend.md` и `references/database.md`. Проект: REST API CRUD с SQLite/Postgres, валидацией и тестами.
- **Web/frontend** — Leptos или Dioxus для веба; Tauri для desktop; egui/Iced/Slint для нативных GUI. Читай `references/frontend.md`. Проект: приложение с формой, состоянием и сохранением данных.
- **Базы данных** — SQLx (или Diesel/SeaORM), миграции, транзакции, индексы, N+1. Читай `references/database.md`. Проект: слой репозиториев + миграции + интеграционные тесты.
- **Embedded** — STM32 или ESP32: мигание LED, кнопка, UART/логи, таймеры, прерывания/async. Читай `references/embedded.md`. Проект: контроллер с датчиком и выводом по UART.

## Этап 8. Инженерная зрелость

Темы: `fmt`/`clippy` в CI, тесты всех уровней, `tracing` и логи, обработка ошибок на границах, безопасность (секреты, валидация, параметризованный SQL), профилирование, `unsafe`/Miri, документация.

Умею: довожу проект до состояния «можно отдать другому разработчику»: понятная структура, тесты, логи, конфиг из окружения, README.

## Как вести ученика

- Держи в фокусе один этап; не пересказывай весь маршрут в первом ответе.
- При переходе к этапу проверяй критерий предыдущего коротким вопросом.
- Для возвращения к старому материалу используй интервальное повторение: через несколько тем попроси объяснить или решить похожую задачу без подсказок.
- Обновляй план под цель ученика; не заставляй учить embedded, если он хочет веб — дай основы языка и ветку веба.
