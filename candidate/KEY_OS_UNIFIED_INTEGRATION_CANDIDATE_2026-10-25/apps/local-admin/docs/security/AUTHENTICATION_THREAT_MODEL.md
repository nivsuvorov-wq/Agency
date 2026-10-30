# KEY OS — краткая модель угроз аутентификации

**Статус:** `DESIGN_DRAFT / INTERNAL_ONLY`

| Угроза | Пример | Основные контроли | Обязательная проверка |
|---|---|---|---|
| Перебор пароля / credential stuffing | Массовые попытки входа | Rate limit по IP и нормализованному email, безопасные ответы, мониторинг | Нагрузочный тест с параллельными попытками и проверкой отсутствия email enumeration |
| Session fixation/theft | Повторное использование токена | Случайный opaque token, rotation, HttpOnly/Secure cookie, TLS, серверный revoke | Старый token после login/rotation/logout не работает |
| CSRF | Чужой сайт инициирует PATCH/POST с cookie | SameSite + Origin allowlist + CSRF token | Cross-origin mutation отклоняется, данные не меняются |
| IDOR / горизонтальное повышение доступа | Агент меняет ID лида в URL | Server-derived AuthContext, object-level authorization, SQL predicates | Матрица пользователей A/B/manager и прямые API запросы |
| Вертикальное повышение доступа | Подмена role/admin в payload | Роль только из БД/активного членства | Подмена каждого client-controlled identity field не влияет на результат |
| Доступ после увольнения | Сессия остаётся активной после блокировки | Проверка user/membership status на запросе, revoke all sessions | Следующий запрос после деактивации отказан |
| Утечка секретов | Token/password попал в лог или URL | Redaction, allowlist логируемых полей, секреты вне репозитория | Автоматический поиск секретов в тестовых логах и error responses |
| Компрометация reset/invite | Повторное использование ссылки | Хеш токена в БД, TTL, одноразовость, revoke after use | Токен нельзя использовать повторно или после expiry |
| Ошибка БД / частичная транзакция | Cookie выдан при неуспешном сохранении сессии | Сначала commit session, затем Set-Cookie; fail closed | Fault injection на DB insert/commit |
| Ошибки конфигурации | Случайный публичный deployment local JSON | Startup guard, env validation, deny-by-default, release gate | Негативный startup test и проверка режима storage |

## Остаточный риск

Текущий runtime — loopback-only prototype с Local JSON и без auth. Описанные меры являются целевой архитектурой, не действующими защитами. До реализации и тестирования нельзя использовать реальные персональные данные.
