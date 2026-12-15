# Backend на Rust

Главная мысль для ученика: веб-сервер на Rust — это обычная программа с асинхронным runtime, а фреймворк только маршрутизирует HTTP-запросы и помогает разбирать/отвечать. Сначала научи HTTP и Tokio, потом фреймворк.

## Выбор фреймворка

| Фреймворк | Когда уместен |
|---|---|
| Axum 0.8.x | Новый проект на Tokio + Tower; композируемые экстракторы, типобезопасные маршруты, большая экосистема Tower. Хороший выбор по умолчанию. |
| Actix Web 4.x | Существующий проект/команда на Actix; нельзя в одном приложении мешать роутеры разных фреймворков. |
| Rocket 0.5.x | Макросы и «батарейки», быстрый старт, если проект уже на Rocket. |

Не переписывай чужой проект на другой фреймворк ради моды; для нового учебного проекта бери Axum.

## Минимальная корректная архитектура (Axum)

1. `#[tokio::main] async fn main() -> Result<(), Box<dyn std::error::Error>>`.
2. Инициализация `tracing`/конфига; пул БД создаётся один раз и кладётся в состояние.
3. `Router::new().route(...).with_state(AppState)`; состояние — клонируемая дешёвая структура (`Arc`/пул).
4. Обработчик: `async fn handler(State(state): State<AppState>, Path(id): Path<u64>) -> Result<Json<T>, AppError>`.
5. Экстракторы выполняются по порядку; поглощающий тело экстрактор (`Json`, `Form`) — последним.
6. Ошибка — свой enum, реализующий `IntoResponse`; наружу — стабильный JSON `{ "error": { "code", "message" } }`, внутрь — лог причины. Не пробрасывай SQL/секреты пользователю.
7. `axum::serve(listener, app).with_graceful_shutdown(...)`.
8. Middleware — через `tower-http`: `TraceLayer`, `CorsLayer`, `TimeoutLayer`, `CompressionLayer`; не пиши свои аналоги без причины.
9. `/healthz` (живость) и `/readyz` (БД/зависимости) — без аутентификации.

## Что обязательно объяснить новичку

- **Runtime не поток на запрос.** Блокирующие вызовы (`std::fs`, тяжёлый CPU, синхронный клиент БД) останавливают воркер Tokio; используй async API или `spawn_blocking`.
- **`State` — не глобальная переменная.** Состояние передаётся явно; `Arc<Mutex<...>>` внутри обработчика держи коротко и не через `.await`.
- **`?` в обработчике.** Он работает, только если тип ошибки преобразуется в твой `AppError` (`From`) или обработчик возвращает `Result`. Показывай это на примере.
- **Extractor rejections.** Невалидный JSON/путь даёт автоматический ответ 4xx; если нужен свой формат — объясни `JsonRejection` и ручной разбор.
- **Маршруты.** В Axum 0.8 параметр пути — `/{id}`, а не `/:id`. Проверь версию в `Cargo.toml`.
- **CORS** — это про браузер, а не про безопасность API; `allow_origin(Any)` + credentials — распространённая ошибка.
- **JSON.** `serde` + `#[derive(Serialize, Deserialize)]`; имена полей и валидация на границе; `#[serde(rename_all = "camelCase")]` при необходимости.
- **Валидация на сервере** обязательна, даже если есть клиентская.
- **Таймауты и лимиты** на внешние вызовы и тела запросов; ретраи — только для идемпотентных операций.
- **Тесты.** `tower::ServiceExt::oneshot` для роутера; интеграционные тесты с настоящей БД (SQLite в памяти/файле или Postgres в контейнере), не моки SQL.

## Учебные проекты (по возрастанию)

1. `GET /` и `GET /hello/{name}` — маршруты, Path, JSON.
2. CRUD-заметки в памяти: состояние, ошибки 404/400, тесты.
3. Тот же CRUD на SQLx + SQLite с миграциями (см. `database.md`).
4. Аутентификация: хеширование пароля (Argon2id), серверные сессии в cookie (HttpOnly, Secure, SameSite), CSRF для изменяющих запросов; не JWT в localStorage.
5. Фоновые задачи, пагинация, загрузка файлов, SSE/WebSocket — по потребности.
6. Наблюдаемость: `tracing` с request id, `/healthz`, `/readyz`, graceful shutdown.

## Прочие фреймворки: на что смотреть

- **Actix Web**: `App::new().service(...)`, `web::Json`, `HttpResponse`, `#[actix_web::main]`/Tokio; свои экстракторы `FromRequest`; middleware — `wrap`. Проверяй API по https://actix.rs/docs/ и docs.rs/actix-web/.
- **Rocket**: `#[get("/<name>")]`, `#[launch]`, `Responder`, формы через `FromForm`; API сверяй с https://rocket.rs/guide/.
- **Tower**: сервис = функция `Request -> Response`; слои `Layer`; `ServiceBuilder` для упорядочивания middleware.
- **Serde**: `#[serde(deny_unknown_fields)]`, `#[serde(default)]`, `#[serde(tag = "...")]`; проверка формата — docs.rs/serde/.

## Источники

- Axum: https://docs.rs/axum/latest/axum/ ; примеры: https://github.com/tokio-rs/axum/tree/main/examples
- Actix Web: https://actix.rs/docs/ ; https://docs.rs/actix-web/latest/actix_web/
- Rocket: https://rocket.rs/guide/
- Tokio: https://tokio.rs/tokio/tutorial ; https://docs.rs/tokio/latest/tokio/
- Tower: https://docs.rs/tower/latest/tower/ ; Tower-HTTP: https://docs.rs/tower-http/latest/tower_http/
- Serde: https://serde.rs/
- thiserror: https://docs.rs/thiserror/latest/thiserror/ ; anyhow: https://docs.rs/anyhow/latest/anyhow/
- tracing: https://docs.rs/tracing/latest/tracing/
- OWASP Cheat Sheet Series: https://cheatsheetseries.owasp.org/
