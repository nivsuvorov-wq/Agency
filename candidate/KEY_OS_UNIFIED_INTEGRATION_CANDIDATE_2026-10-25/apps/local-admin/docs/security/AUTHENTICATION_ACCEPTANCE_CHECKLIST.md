# KEY OS — критерии приёмки аутентификации

**Статус:** `NOT_IMPLEMENTED / INTERNAL_ONLY`  
**Назначение:** обязательный checklist перед подключением аутентификации к HTTP runtime. Ни один пункт не считается пройденным без воспроизводимого теста или зафиксированного доказательства.

## A. Учётные записи и пароли

- [ ] Пароли не хранятся/не логируются в открытом виде; используется утверждённый Argon2id (или отдельно одобренный scrypt) с индивидуальной солью.
- [ ] Хеши имеют версионируемый формат; ошибка проверки хеша не приводит к обходу проверки.
- [ ] Неправильный пароль, неизвестный email и неактивная учётная запись возвращают одинаковый внешний ответ login.
- [ ] Приглашённый, suspended, deactivated пользователь не получает сессию.
- [ ] Нет публичной саморегистрации и нет универсальных/дефолтных паролей.
- [ ] Создание первого администратора возможно только через контролируемую одноразовую bootstrap-процедуру; повторный запуск безопасен и не повышает права существующего пользователя.
- [ ] Ограничения длины пароля проверяются до хеширования; длинный корректный пароль не обрезается молча.

## B. Сессии и cookie

- [ ] Session token создаётся криптографически стойким генератором и имеет достаточную энтропию (рекомендуется не менее 256 случайных бит).
- [ ] В БД хранится только hash/token digest; поиск по нему индексирован и уникален.
- [ ] Cookie имеет `HttpOnly`, `Secure`, `SameSite=Lax` или более строгий утверждённый режим, `Path=/`, без `Domain`; production использует HTTPS и корректный `__Host-` префикс.
- [ ] Token не попадает в localStorage/sessionStorage, URL, HTML, логи, аналитику или сообщения об ошибках.
- [ ] После login/повторной аутентификации происходит ротация session token; старый token более не работает.
- [ ] Logout отзывает сессию на сервере; скопированный старый cookie после logout получает отказ.
- [ ] Idle и absolute expiry проверяются сервером; истёкшая сессия не оживает после обращения.
- [ ] Смена пароля отзывает все активные сессии пользователя (либо действует отдельное утверждённое правило с повторной аутентификацией текущей сессии).
- [ ] Деактивация пользователя, отзыв членства или изменение роли прекращает доступ в соответствии с утверждённой политикой; проверка выполняется на следующем запросе без ожидания длинного кэша.
- [ ] Параллельные запросы logout/refresh/rotation не позволяют повторно использовать отозванный token.

## C. CSRF, origin и HTTP

- [ ] Каждый state-changing endpoint защищён проверкой Origin и CSRF token; `SameSite` используется только как дополнительный слой.
- [ ] Запрос с чужим Origin, отсутствующим/невалидным CSRF token или неправильным методом отвергается без изменения данных.
- [ ] CORS не разрешает произвольные origins с credentials.
- [ ] Секреты не попадают в redirect URL, query string или Referer.
- [ ] Чувствительные ответы имеют `Cache-Control: no-store`; security headers сохраняются после внедрения middleware.
- [ ] Login и reset имеют rate limit по IP и нормализованному email; тестируется обход простым изменением регистра email и параллельными запросами.
- [ ] Нагрузочные/abuse-тесты не допускают неограниченного роста сессий, тела запроса или дорогостоящих операций хеширования.

## D. Доверенная идентичность и авторизация

- [ ] Все `/api/*` endpoint-ы, кроме явно утверждённого allowlist, требуют действующую серверную сессию.
- [ ] В `AuthContext` попадают только проверенные `userId`, `organizationId`, `role`, `sessionId`; поля из payload/query/custom headers игнорируются для определения личности и прав.
- [ ] Подмена `userId`, `role`, `organizationId`, `assignedTo` не даёт дополнительных прав.
- [ ] Пользователь без активного членства не может обращаться к данным организации; suspended/removed membership немедленно блокирует доступ.
- [ ] Агент A не читает и не меняет лид агента B через list, direct ID, PATCH, dashboard, tasks, events, search/history/export.
- [ ] Агент не может переназначить лид; manager/admin могут назначать только в пределах своей организации.
- [ ] Неизвестная роль/операция отклоняется по умолчанию.
- [ ] Списки, счётчики, задачи, события, поиск и audit не раскрывают скрытые записи через побочные агрегаты.
- [ ] Object-level access predicates выполняются в запросе к хранилищу/транзакции, а не только после загрузки данных в приложение.

## E. PostgreSQL, миграции и отказоустойчивость

- [ ] Новая миграция добавляет auth/session schema без переписывания уже опубликованных миграций.
- [ ] На disposable PostgreSQL проверены fresh install, повторный запуск мигратора, rollback на искусственной ошибке и поведение FK/unique/index constraints.
- [ ] Ошибка при создании session не оставляет частично активную сессию и не выдаёт cookie.
- [ ] Ошибка при аудите критической операции откатывает бизнес-изменение в той же транзакции, где это требуется политикой.
- [ ] Недоступность БД приводит к fail-closed ответу; нет fallback на локальный JSON или доверие к клиенту.
- [ ] Проверены конкурентные login/logout/revoke, смена роли одновременно с API-запросом и повторное использование отозванной сессии.
- [ ] Резервное копирование, восстановление, ротация секретов и удаление/retention сессий описаны и проверены.

## F. Тесты и эксплуатация

- [ ] Unit tests для password hashing, нормализации email, session expiry, token rotation и CSRF.
- [ ] Integration tests на реальном disposable PostgreSQL, не только mock/fake clients.
- [ ] HTTP integration tests проверяют коды ответа, cookie attributes, отсутствие утечек и авторизацию всех endpoints.
- [ ] Браузерные тесты проверяют login/logout, истечение сессии, refresh, CSRF и ошибки сети.
- [ ] Проверены логирование без секретов, безопасные ошибки и alerting на массовые неудачные входы.
- [ ] Документированы процедура увольнения/блокировки сотрудника, emergency session revocation, восстановление администратора и обработка компрометации.
- [ ] Выполнен независимый security review; все Critical/High findings устранены и повторно проверены.

## G. Обязательные доказательства

Для каждого пункта сохранять: ID теста/команды, окружение, версию кода, результат, timestamp и артефакт лога без секретов. Отметка «код написан» не равна «критерий принят».

## Release gate

Пока любой обязательный пункт не выполнен, либо нет подтверждения настоящей PostgreSQL/browser acceptance, статус остаётся `INTERNAL_ONLY`. Запрещено подключать production DB, импортировать реальные клиентские данные, выставлять сервис в интернет или объявлять релиз готовым. Снятие ограничения требует отдельного явного решения владельца после review.

## H. Credential/session schema checkpoint

- [ ] Fresh disposable PostgreSQL accepts migrations 001 and 002 in order.
- [ ] Re-running the migrator skips recorded migrations without changing the schema.
- [ ] Active user without `password_hash` is rejected by PostgreSQL; invited user may have no password hash.
- [ ] Duplicate `token_hash`, digest lengths other than 32 bytes, invalid expiry order, and inconsistent revocation metadata are rejected by PostgreSQL.
- [ ] Session records store only digests; tests and logs prove raw session/CSRF tokens are not persisted or logged.
- [ ] Deleting an eligible test user cascades to its sessions; normal account offboarding should use status change and explicit session revocation, not hard delete.
- [ ] Migration rollback is verified on a disposable database by fault injection; do not claim this from static tests.
