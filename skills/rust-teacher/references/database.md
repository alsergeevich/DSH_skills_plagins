# Базы данных на Rust

## Выбор инструмента

| Инструмент | Модель | Когда уместен |
|---|---|---|
| SQLx 0.9.x | async SQL, макросы с проверкой на этапе компиляции | Новый проект; хочется писать SQL руками и сохранить проверку типов; Postgres/SQLite/MySQL |
| Diesel 2.4.x | sync, типизированный query builder/ORM | Уже есть Diesel-проект или нравится строгая схема/типизация; в async — через `diesel-async` или `spawn_blocking` |
| SeaORM 2.0.x | async ORM поверх SQLx | Быстрый CRUD с сущностями/связями; готовность платить за генерацию запросов и меньше видеть SQL |
| rusqlite | sync SQLite | Локальные инструменты, встраиваемые приложения; в async-обработчике — `spawn_blocking` |
| tokio-postgres | async драйвер Postgres | Нужен прямой контроль без SQLx-абстракций |

Движок: PostgreSQL — многопользовательский сервер; SQLite — встроенный/однопользовательский (один писатель). Не обещай, что SQLite выдержит многопользовательскую серверную нагрузку.

## Что должно быть известно до ORM/query builder

- Таблицы, первичный ключ, внешний ключ, `NOT NULL`, `UNIQUE`, `CHECK`; нормализация; индексы.
- `SELECT/INSERT/UPDATE/DELETE`, `JOIN`, агрегаты, `GROUP BY`, подзапросы.
- Транзакции и уровни изоляции; ACID; что такое N+1 и как его избежать.
- SQL-инъекции: только параметризованные запросы; идентификаторы/направление сортировки — через allowlist, не интерполяцией.
- Миграции: только вперёд, применённые миграции не редактируют; деструктивные изменения — с бэкапом и expand/contract.

## SQLx 0.9

- Пул создаётся один раз: `PgPoolOptions::new().max_connections(...).acquire_timeout(...)` (или `SqlitePoolOptions`).
- Макросы `query!`/`query_as!` проверяют SQL и типы на этапе компиляции. Им нужна живая БД (переменная `DATABASE_URL` при сборке) **или** офлайн-кэш `.sqlx`, созданный `cargo sqlx prepare`. В CI нужен один из вариантов; не отключай проверку «чтобы собралось».
- Без макросов: `sqlx::query`, `sqlx::query_as::<_, MyRow>(...)` и `#[derive(sqlx::FromRow)]`. Для динамики — `QueryBuilder`.
- Транзакция: `let mut tx = pool.begin().await?;` … запросы с `&mut *tx` … `tx.commit().await?`. Без `commit` транзакция откатится при drop. Не держи транзакцию через HTTP-вызов.
- Миграции: `sqlx migrate add <name>`, `sqlx migrate run`; в коде — `sqlx::migrate!("./migrations")` (проверь путь и версию CLI).
- SQLite: включи `journal_mode=WAL`, `busy_timeout`, `foreign_keys=ON`; один писатель.
- Ошибки: `sqlx::Error` → доменная ошибка приложения; проверяй unique violation через `sqlx::Error::Database(db)`; не `unwrap`.
- Частые ошибки первокурсника: несовпадение типов (часто из-за `Option<T>`); не включены фичи (`runtime-tokio`, `sqlite`, `postgres`, `macros`, `migrate`, `uuid`, `chrono`/`time` — сверь с Cargo.toml); устаревший `.sqlx`.

## Diesel 2.4

- Синхронный; backend выбирается фичей (`postgres`/`sqlite`/`mysql`). В async — `diesel-async` + пул или `spawn_blocking`.
- `diesel_cli` (отдельный бинарь) + миграции; `schema.rs` генерируется и подключается (`diesel::table!`).
- Модели: `Queryable`, `Selectable`, `Insertable`, `AsChangeset`, `#[derive(...)]`; `belongs_to`/`has_many` для связей; `diesel::insert_into`, `.values`, `.filter`, `.load`, `.get_result`.
- Типы ошибок `diesel::result::Error`; `OptionalExtension` для `Option`.
- Объясняй: `Queryable` и `Insertable` — отдельные представления строки БД и данных приложения; чаще всего это разные структуры.
- Частые ошибки: забыл `use diesel::prelude::*` или `use schema::*`; несовпадение порядка полей; не запущены миграции; попытка вызвать sync-код в async без `spawn_blocking` (блокирует рантайм).

## SeaORM 2.0

- Async ORM поверх SQLx: `Entity`, `Model`, `ActiveModel`; `sea-orm-cli generate entity`; `QueryFilter`/`QuerySelect`; связи через `Relation`.
- `Database::connect(...)`; транзакции — через `TransactionTrait` (`db.begin().await?`).
- Миграции — крейт `sea-orm-migration` (или SQL миграции); сверь способ с версией.
- Скрытые запросы: `find_with_related`, ленивая загрузка связей, N+1. Объясняй, какие SQL уходят в БД.
- Частые ошибки: устаревшие сущности после изменения схемы; неверный тип `ActiveModel`; забыть, что nullable-поля — `Option<T>`.

## rusqlite и tokio-postgres

- `rusqlite`: `Connection::open`, `params![]`, prepared statements, `transaction()`; блокирующий — в async оборачивай в `spawn_blocking`.
- `tokio-postgres`: `connect` возвращает клиент + задачу подключения, которую нужно заспавнить; запросы `client.query`; параметры `&[&(dyn ToSql + Sync)]`; TLS через фичи.
- Оба — когда нужен минимальный контроль, а не фреймворк.

## Учебные проекты и проверка

1. Схема `tasks(id, title, done, created_at)` + миграция.
2. CRUD-репозиторий; тесты на реальной БД (SQLite в файле/памяти или контейнер Postgres).
3. Связи: проекты и задачи, запрос с JOIN, подсчёт.
4. Транзакция: перевод/списание с проверкой остатка.
5. Индексы и `EXPLAIN (ANALYZE, BUFFERS)` на Postgres; продемонстрировать эффект.
6. N+1: увидеть проблему и исправить join/батчем.

## Источники

- SQLx: https://docs.rs/sqlx/0.9.1/sqlx/ ; репозиторий: https://github.com/launchbadge/sqlx ; офлайн-режим: https://docs.rs/sqlx/latest/sqlx/#offline-mode ; CLI: https://github.com/launchbadge/sqlx/blob/main/sqlx-cli/README.md
- Diesel: https://diesel.rs/ ; guides: https://diesel.rs/guides/ ; docs: https://docs.rs/diesel/2.4.1/diesel/ ; diesel-async: https://docs.rs/diesel-async/latest/diesel_async/
- SeaORM: https://www.sea-ql.org/SeaORM/ ; docs: https://docs.rs/sea-orm/2.0.4/sea_orm/ ; репозиторий: https://github.com/SeaQL/sea-orm
- rusqlite: https://docs.rs/rusqlite/latest/rusqlite/ ; tokio-postgres: https://docs.rs/tokio-postgres/latest/tokio_postgres/
- SQLite: https://www.sqlite.org/docs.html ; PostgreSQL: https://www.postgresql.org/docs/current/
