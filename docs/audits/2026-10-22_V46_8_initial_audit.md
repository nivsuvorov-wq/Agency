# KEY OS V46.8 — результаты аудита и задание на исправление

Объект: `KEY_OS_V46_8_Audit_Append_Only_Hardening_Candidate.zip` (корень проекта `KEY_OS_V46_8_Cloud_Voice_Candidate/`).
Статус релиза остаётся `INTERNAL_ONLY`. Не повышать статус и не менять формулировки о готовности.

## 0. Правила работы для исполнителя

1. Исправлять только то, что перечислено в разделах A и B. Ничего не переписывать «заодно».
2. Работать в отдельной ветке. После каждого дефекта запускать релевантные тесты.
3. Код в `core/`, `semantic/`, `server/` менять в исходниках, затем пересобрать релиз `python3 build/build.py`. Файл в `release/` руками не править.
4. После изменения исходников обновить `manifest.json` (размеры и SHA256 компонентов и итогового файла), иначе сборка упадёт на проверке целостности.
5. Для каждого дефекта: добавить регрессионный тест, который падает до исправления и проходит после.
6. В конце вернуть отчёт: по каждому ID статус «исправлено / не исправлено / не проверено», список изменённых файлов, результат запуска каждого тестового скрипта. Не писать, что тест запускался, если он не запускался.
7. Не удалять код как «мёртвый» без проверки динамических вызовов и маршрутов.

Как были получены результаты: чтение исходников, запуск тестов (Node 22.22.2), воспроизведение на локальных заглушках (скрипты в приложениях А и Б). PostgreSQL, реальный браузер и реальный API распознавания речи не использовались.

---

## A. Исправить обязательно

### D-01 (High, P1) Сервер падает при обрыве загрузки до проверки подписи

- **Файл:** `server/src/server.mjs`, строки 39–46 (основной путь чтения тела) и обработчик `http.createServer` целиком.
- **Статус:** Confirmed. Воспроизведено (приложение А).
- **Проблема:** цикл `for await (const chunk of req)` не обёрнут в `try/catch`. Если клиент рвёт соединение, не дослав тело, выбрасывается `Error: aborted` (ECONNRESET), необработанный reject завершает процесс с кодом 1. Это происходит до проверки подписи, то есть без авторизации. Для голосового роута (строки 22–38) `try/catch` есть, для основного нет.
- **Ожидаемое поведение:** обрыв соединения не влияет на работу сервера.
- **Что сделать:**
  1. Обернуть весь асинхронный обработчик в `try/catch`. В `catch` отвечать 400, если ответ ещё не отправлен и сокет жив, иначе ничего не делать.
  2. Добавить `req.on('error', ...)` и `server.on('clientError', ...)` (закрывать сокет с 400).
  3. Не логировать тело запроса и персональные данные.
- **Критерии приёмки:** скрипт из приложения А печатает `health after aborted upload: 200` и `server process exited: null`. Добавить этот сценарий как автоматический тест в `server/tests/` (запуск сервера с заглушкой `pg` допустим, либо вынести обработчик в тестируемую фабрику).
- **Регрессия:** вебхук с корректной подписью по-прежнему отвечает 202/200; тело больше 256 КБ по-прежнему 413; голосовой роут не изменился.

### D-02 (High, P1) Клиентские тесты проверяют не тот релиз

- **Файлы:** `tests/test_agent_command_regression.cjs`, `test_event_result_sheet.cjs`, `test_lead_first_task_regression.cjs`, `test_runtime_smoke.cjs`, `test_static_analysis.cjs`, `test_voice_controller.cjs`, `test_voice_intelligence.cjs`.
- **Статус:** Confirmed. Все они читают `release/KEY_OS_Event_Core_v46_7_Voice_Intelligence_Candidate.jsx`. Ни один не читает `release/KEY_OS_Event_Core_v46_8_Cloud_Voice_Candidate.jsx`. Между этими файлами 117 строк различий: ветка облачной записи в общем голосовом контроллере (`const cloudEnabled`, `cloudRecorder`, ранние `return` в `start` и `stop`) нигде не тестируется в сборе.
- **Что сделать:**
  1. Брать путь к проверяемому релизу из `manifest.json` (`output.file`), а не из жёсткой строки. Общий хелпер, например `tests/_release_path.cjs`.
  2. Прогнать все тесты на v46_8. Если какой-то упадёт, сообщить причину, не ослаблять проверку.
  3. Добавить тест контроллера для ветки `cloudEnabled`: `window.KEYVoiceCloud` с `isEnabled() === true` и заглушкой `createRecorder`. Проверить: `supported` истинно без `SpeechRecognition`, `provider === "cloud"`, транскрипт доходит до `appendFinal`, `stop()` переводит в `processing`, ошибка `start()` переводит в `error`, при выключенном облаке старый путь работает без изменений.
- **Критерий приёмки:** `grep -L "v46_7" tests/*.cjs` не находит ссылок на v46_7 в тестах основного релиза, кроме явно оставленных регрессий старой версии.

### D-03 (Medium, P1) Тест падает из-за жёсткого пути к TypeScript

- **Файл:** `tests/test_event_result_sheet.cjs`, строка 5: `require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript')`.
- **Статус:** Confirmed. Результат запуска: `Cannot find module`, код выхода 1.
- **Проблема:** путь существует только на машине автора. В CI (`.github/workflows/key-os-candidate-ci.yml`, Node 20, `npm install`) шаг `npm test` в корне тоже упадёт.
- **Что сделать:** `require('typescript')`, зависимость уже есть в `package.json` (`devDependencies`).
- **Критерий приёмки:** `npm install && node tests/test_event_result_sheet.cjs` проходит на чистом клоне. Проверить, что остальные тесты не используют другие абсолютные пути (`grep -rn "/opt/\|/home/\|/Users/" tests server/tests`).
- **Примечание:** в отчёте `AUDIT_APPEND_ONLY_HARDENING_REPORT.md` написано про «периодические таймауты». В моём прогоне таймаутов не было, каждый скрипт уложился в 4 секунды. Полную команду `npm test` одной цепочкой я не запускал. Исполнителю: запустить её целиком и сообщить результат.

### D-04 (Medium, P1) Утечки микрофона в облачном клиенте

- **Файл:** `semantic/06_voice_cloud_client_v46_8.js`, функция `start()` (строки 32–67) и `stop()` (69–72).
- **Статус:** Confirmed на симуляции с заглушками `MediaRecorder` и `getUserMedia` (приложение Б). В реальном браузере не проверялось.
- **Три сценария:**
  - **A.** `new MediaRecorder(...)` бросает исключение после выдачи доступа к микрофону. `start()` не освобождает `stream`. Результат: 1 живая дорожка вместо 0.
  - **B.** `stop()` вызван, пока открыт запрос разрешения (`recorder === null`). Он вызывает `cleanup()` и `emit('ready')`, затем `getUserMedia` разрешается и запись всё равно стартует. `getState()` показывает `listening`, остановить уже нечем.
  - **C.** Два быстрых вызова `start()` до ответа на запрос разрешения. `active` выставляется только в конце, защита от повторного входа не работает. Открыто 2 потока, после одного `stop()` остаётся 1 живая дорожка.
- **Что сделать:**
  1. Ввести состояние запуска (например `starting`), повторный `start()` во время него возвращает тот же промис.
  2. Обернуть создание рекордера в `try/catch` с `cleanup()` при ошибке.
  3. В `stop()` во время `starting` пометить отмену, а после получения потока сразу остановить дорожки и не начинать запись.
  4. В контроллере (`core/KEY_OS_Core_Base.jsx`, `const start = () => {` в блоке `cloudEnabled`) не создавать новый `cloudRecorder`, пока предыдущий не завершён.
- **Критерии приёмки:** скрипт из приложения Б печатает 0 живых дорожек в сценариях A и B и ровно 1 открытый поток в C. Те же три сценария добавить в `tests/test_voice_cloud_client.cjs`.
- **Дополнительно (желательно в тот же проход):** автоостановка записи по длительности. Сервер принимает до 20 МБ (`VOICE_TRANSCRIPTION_MAX_BYTES`), клиент не ограничивает запись. Показывать пользователю понятный текст ошибки вместо кода (`audio_too_large`, `transcription_http_413`).

### D-05 (High, P1) Один и тот же телефон даёт разные ключи контакта

- **Файлы:** `server/src/repository.mjs` строка 7 (`phoneKeyOf`), `server/sql/001_init.sql` и `002_phone_key_normalization.sql` (генерируемая колонка `phone_key`), клиентская функция `keyHasDuplicatePrototypeClientPhone` в `core/KEY_OS_Core_Base.jsx` (строка 5157).
- **Статус:** Confirmed логикой и проверкой нормализации.
- **Проблема:** сервер и БД оставляют только цифры:
  - `+7 (900) 123-45-67` → `79001234567`
  - `8 900 123-45-67` → `89001234567`
  - `9001234567` → `9001234567`

  Это три разных ключа одного человека. Клиент сравнивает последние 10 цифр и дубль находит. Правила на клиенте и сервере расходятся. Уникальный индекс не защищает. Лендинг K15 (Воронеж) получает номера в обоих форматах.
- **Что сделать:**
  1. Единое правило нормализации для сервера, БД и клиента. Предлагаемое: взять цифры; если 11 цифр и первая `7` или `8`, отбросить первую; если 10 цифр, оставить; иначе оставить как есть (иностранные и некорректные номера не склеивать). Если владелец продукта выберет другое правило, зафиксировать его в коде одним местом.
  2. Новая миграция `007_phone_key_ru_normalization.sql`. Прежние файлы не редактировать. Перед созданием уникального индекса сделать preflight-скрипт, который показывает группы контактов, схлопывающиеся в один ключ. Автоматически не сливать и не удалять контакты, как и в 002.
  3. `phoneKeyOf` в `repository.mjs` должен совпадать с правилом БД. Покрыть тестом на примерах выше плюс пустое значение, буквы, короткий номер, номер с добавочным.
  4. Клиентскую функцию привести к тому же правилу или явно использовать общий хелпер.
- **Критерии приёмки:** три формата одного номера дают один ключ и одну запись контакта в `server/tests/crm-repository.test.mjs` и в `postgres-acceptance.mjs`. Параллельная отправка двух форматов не создаёт дубль.
- **Требует проверки на живой БД:** миграция не запускалась мной. Исполнитель должен прогнать `npm run test:postgres` (Docker-Compose есть в `server/docker-compose.postgres-test.yml`) или честно написать, что не смог.

---

## B. Исправить после решения владельца продукта

Здесь нужны бизнес-решения. Без них исполнитель не выбирает вариант сам: либо запрашивает у владельца, либо реализует предложенный вариант по умолчанию и помечает его как «ожидает подтверждения».

### D-06 (Medium, P2) Публичная форма может перезаписать данные существующего контакта

- **Файл:** `server/src/repository.mjs`, строки 105–118.
- **Статус:** Likely (по коду, на БД не проверялось).
- **Проблема:** при совпадении контакта по телефону `UPDATE` ставит `email=COALESCE(NULLIF($4,''),email)`, а также `name` и `phone`: новое значение всегда побеждает. Тот, кто знает чужой телефон, может подставить свой email и потом получать письма вместо клиента.
- **Вариант по умолчанию:** не перезаписывать уже заполненные `name`, `email`, `phone`. Заполнять только пустые поля. Расхождения сохранять в отдельное поле или событие для ручной проверки.
- **Критерий:** тест: контакт с email A, новая заявка с тем же телефоном и email B, email остаётся A, расхождение зафиксировано.

### D-07 (Medium, P2) Новые лиды никому не видны

- **Файлы:** `server/src/repository.mjs` (INSERT в `key_leads` не задаёт `responsible_user_id`), `server/src/lead-scope-repository.mjs`, `task-scope-repository.mjs`, `contact-scope-repository.mjs`.
- **Статус:** Confirmed. В коде нет ни одного `UPDATE key_leads`. Лид из вебхука имеет `responsible_user_id = NULL`, поэтому ни один агент не видит его через защищённые репозитории. Старое поле `responsible_id` (text) адаптер тоже не заполняет.
- **Что сделать:** описать (не обязательно реализовать) в `AUTHORIZATION_DECISION_REGISTER_V46_8.md`, кто и как назначает ответственного. Если владелец хочет автоназначение, предложить минимальную реализацию с записью в `key_audit_events`. Пока решения нет, не подключать роуты `crm-http.mjs` к `server.mjs`.

### D-08 (Medium, P2) Списки лидов и задач сортируются по случайному UUID

- **Файлы:** `lead-scope-repository.mjs` (`ORDER BY l.lead_id DESC`, курсор `l.lead_id < $3`), `task-scope-repository.mjs` (`ORDER BY t.id DESC`, курсор `t.id < $3`).
- **Статус:** Confirmed по коду. `lead_id` создаётся через `randomUUID()` в `adapter.mjs`, `key_tasks.id` через `gen_random_uuid()`. Порядок «по убыванию» не соответствует времени, постраничная выдача корректна технически, но бесполезна для работы.
- **Что сделать:** сортировка лидов по `(received_at DESC, lead_id DESC)`, задач по `(due_at ASC, id ASC)` или `(created_at DESC, id DESC)`: выбрать с владельцем. Курсор должен быть составным (время и id), а не только UUID. Подобрать индексы под выбранную сортировку.
- **Критерий:** тест с тремя записями в разном порядке создания возвращает ожидаемый порядок и корректно переходит на вторую страницу без пропусков и повторов.

### D-10 (Medium, P2) Локальное хранилище затирает данные и скрывает ошибки записи

- **Файл:** `core/KEY_OS_Core_Base.jsx`, `KEYPrototypeRepositoryV459` (строки 5098–5140) и хук `useKEYPrototypeCollectionV459` (после строки 5150).
- **Статус:** Confirmed по коду; в браузере не запускалось.
- **Проблема 1:** `read()` при несовпадении `schemaVersion`, коллекции или формата возвращает `fallback`. Затем `useEffect` на монтировании вызывает `write(collection, fallback)` и перезаписывает исходные данные. Откат на старую версию или повреждённая запись приводят к потере данных.
- **Проблема 2:** результат `write()` (`quota_exceeded`, `storage_write_failed`) не используется. Пользователь не узнаёт, что изменения не сохранены.
- **Что сделать:** при нечитаемой или более новой записи не перезаписывать её автоматически: сохранить копию под отдельным ключом (`…:backup:<время>`) и показать предупреждение. Ошибку `write()` показывать пользователю (тост или баннер). Покрыть тестами.
- **Примечание:** это прототипное хранилище, в README оно отмечено как «не для реальных ПДн». Приоритет зависит от того, используется ли оно с реальными данными.

### D-12 (Medium, P2, латентно) Команда создания задачи без проверки прав на объект

- **Файл:** `server/src/crm-repository.mjs`, `recordInteractionAndCreateTask`.
- **Статус:** Hypothesis. Сейчас роут не подключён, уязвимость не эксплуатируема.
- **Проблема при подключении:**
  - нет проверки, что актор имеет доступ к `contactId` и `leadId` (только что лид принадлежит контакту);
  - `assignedTo` может быть любым активным пользователем;
  - `contactId`, `actorId`, `leadId` не проверяются как UUID, при мусорном значении PostgreSQL выбросит `22P02`, а он не превращается в `KEY_CRM_VALIDATION_ERROR` (ответ 5xx вместо 4xx).
- **Что сделать сейчас:** добавить проверку формата UUID (ошибка `KEY_CRM_VALIDATION_ERROR`). Добавить в `AUTHORIZATION_DECISION_REGISTER_V46_8.md` явное условие: перед подключением роута добавить объектную проверку через `requireResourceAccess` и политику назначения задач.

---

## C. Проверить и измерить (не исправлять вслепую)

- **D-09 (Hypothesis).** Нет индекса на `key_tasks(lead_id)`, а все защищённые запросы идут через `JOIN key_leads l ON l.lead_id = t.lead_id`. Заполнить тестовую БД (например 100 тыс. лидов и 300 тыс. задач), выполнить `EXPLAIN (ANALYZE, BUFFERS)` для `listAssignedTasks`, `getAssignedTask`, `updateAssignedTaskStatus`. Если есть Seq Scan и время заметно, добавить миграцию с `CREATE INDEX … ON key_tasks(lead_id)` (и `key_interactions(lead_id)`). Приложить результаты измерений.
- **D-14 (Likely).** `core/KEY_OS_Core_Base.jsx`, `openMessageChannel`: ссылка `https://wa.me/${digits}` получает номер `8 900…` без преобразования в международный формат, WhatsApp такие номера, как правило, не открывает (проверить на устройстве). Событие `MESSAGE_SENT` пишется и показывается «сообщение зафиксировано», даже если `window.open` заблокирован блокировщиком всплывающих окон, а в событие попадает уже URL-кодированный текст (`message` после `encodeURIComponent`). Исправить: приводить номер к `7XXXXXXXXXX`, писать в событие исходный текст, формулировку изменить на «ссылка открыта», учитывать результат `window.open`.

---

## D. Низкий приоритет (P3)

- **D-11.** `crm-repository.mjs`: повтор с тем же `idempotencyKey`, но другими данными, молча возвращает `duplicate: true`. Хранить хеш содержимого команды и при расхождении возвращать конфликт (409 на уровне роута).
- **D-13.** `voice-transcription.mjs`: счётчик запросов срабатывает после чтения тела до 20 МБ (в `server.mjs` тело буферизуется до вызова обработчика). Перенести проверку лимита до чтения тела и добавить ограничение числа одновременных загрузок. Ключ лимита `x-authenticated-user` берётся из заголовка: при `VOICE_TRUST_PROXY_AUTH=true` прокси обязан затирать входящее значение (уже указано в документации, оставить предупреждение).
- **D-15.** `server.mjs`: сравнение `INTERNAL_API_TOKEN` через `!==` (использовать `timingSafeEqual`). Роут `/internal/leads` всегда отвечает 410, при этом переменная `INTERNAL_API_TOKEN` обязательна при старте. Решить: удалить роут и переменную из `required` либо оставить с пометкой.
- **D-16.** Документация и CI: `README.md` начинается с заголовка «V46.3», `package.json` (корень) описывает «V46.7»; нет `package-lock.json` (в CI `npm install` без фиксации версий); `actions/checkout` и `setup-node` указаны по тегам, а не по SHA; в `postgres-acceptance` не запускаются тесты клиентской части. Добавить lock-файлы, обновить заголовки.

---

## E. Не проверено (область для следующего аудита)

- Приёмочные тесты PostgreSQL (`npm run test:postgres`) и миграция `006_audit_append_only.sql` на живой БД.
- HTTP-роуты `crm-http.mjs` в сборе с реальным резолвером сессии и защитой от CSRF: не подключены.
- Реальный браузер, микрофон и мобильные устройства.
- Корректность вызова провайдера распознавания: в `voice-transcription.mjs` модель по умолчанию `gpt-transcribe` и параметр `languages[]`. Сверить с актуальной документацией провайдера и проверить живым запросом; тесты используют заглушку, поэтому ошибка в имени параметра или модели не будет видна.
- Бизнес-логика Event Core, поиск мёртвого кода и дублирования в ядре (479 КБ), доступность и адаптивность интерфейса, перформанс на больших списках.

---

## Приложение А. Воспроизведение D-01

Положить в `server/crash.mjs`. Нужна заглушка модуля `pg` (в моём окружении сети не было): `server/node_modules/pg/index.js` с классом `Pool` без реального подключения. На реальном проекте после `npm install` заглушка не нужна, достаточно мок-пула или не открывать соединение при старте.

```js
import net from 'node:net';
import { spawn } from 'node:child_process';
const env = { ...process.env, DATABASE_URL:'postgres://x', FORM_WEBHOOK_SECRET:'s', INTERNAL_API_TOKEN:'t', PORT:'18787', HOST:'127.0.0.1', PGSSL:'disable' };
const srv = spawn('node', ['src/server.mjs'], { env, stdio:['ignore','pipe','pipe'] });
let out=''; srv.stdout.on('data',d=>out+=d); srv.stderr.on('data',d=>out+=d);
let exited=null; srv.on('exit',(c,s)=>{exited={code:c,signal:s};});
await new Promise(r=>setTimeout(r,800));
const health = await fetch('http://127.0.0.1:18787/health').then(r=>r.status).catch(e=>'ERR '+e.message);
console.log('health before:', health);
await new Promise(res=>{
  const s = net.connect(18787,'127.0.0.1',()=>{
    s.write('POST /webhooks/forms/external-form HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"a":1');
    setTimeout(()=>{ s.destroy(); res(); }, 200);
  });
});
await new Promise(r=>setTimeout(r,1000));
const after = await fetch('http://127.0.0.1:18787/health').then(r=>r.status).catch(e=>'ERR '+(e.cause?.code||e.message));
console.log('health after aborted upload:', after);
console.log('server process exited:', JSON.stringify(exited));
console.log(out.split('\n').slice(0,12).join('\n'));
srv.kill();
```

Фактический результат до исправления: `health before: 200`, `health after aborted upload: ERR ECONNREFUSED`, `server process exited: {"code":1,"signal":null}`, в выводе `Error: aborted ... code: 'ECONNRESET'`.

## Приложение Б. Воспроизведение D-04

Запускать из корня проекта: `node mic_leak_repro.cjs`. Скрипт читает `semantic/06_voice_cloud_client_v46_8.js` и подменяет `MediaRecorder` и `navigator.mediaDevices`.

```js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('semantic/06_voice_cloud_client_v46_8.js','utf8');
function harness(mode){
  let live=0, opened=0; const resolvers=[];
  const makeStream=()=>{opened++;live++;let s=false;return{getTracks:()=>[{stop(){if(!s){s=true;live--;}}}]};};
  class MR{constructor(st,o){ if(mode==='ctor-throws') throw new Error('NotSupportedError'); this.state='inactive';this.mimeType=o.mimeType;} start(){this.state='recording';} stop(){this.state='inactive';this.onstop&&this.onstop();} static isTypeSupported(){return true;}}
  const gum=()=> mode==='ctor-throws' ? Promise.resolve(makeStream()) : new Promise(r=>resolvers.push(()=>r(makeStream())));
  const win={KEYVoiceCloudConfig:{enabled:true}};
  const ctx={window:win,navigator:{mediaDevices:{getUserMedia:gum}},MediaRecorder:MR,Blob,fetch:async()=>({ok:true,json:async()=>({text:'x'})}),console,Promise};
  vm.createContext(ctx); vm.runInContext(src,ctx);
  return {win,resolvers,live:()=>live,opened:()=>opened};
}
(async()=>{
  let h=harness('ctor-throws'), r=h.win.KEYVoiceCloud.createRecorder({});
  await r.start().catch(()=>{});
  console.log('A) живых дорожек после неудачного start():',h.live(),'(ожидается 0)');

  h=harness('prompt'); r=h.win.KEYVoiceCloud.createRecorder({});
  let p=r.start(); r.stop(); h.resolvers.forEach(f=>f()); await p;
  console.log('B) после stop() до ответа на запрос разрешения: живых дорожек',h.live(),'| состояние',JSON.stringify(r.getState()),'(ожидается 0 / idle)');

  h=harness('prompt'); r=h.win.KEYVoiceCloud.createRecorder({});
  const p1=r.start(), p2=r.start(); h.resolvers.forEach(f=>f()); await Promise.all([p1,p2]);
  console.log('C) двойной start(): открыто потоков',h.opened(),'(ожидается 1)');
  r.stop(); await new Promise(x=>setTimeout(x,20));
  console.log('   после одного stop(): живых дорожек',h.live(),'(ожидается 0)');
})();
```

Фактический результат до исправления: A) 1, B) 1 и состояние `listening`, C) 2 потока и после `stop()` 1 живая дорожка.


## Current repository/product provenance notice — 2026-12-24 (G155)

This report is a dated audit of the named October 2026 ZIP/candidate artifact, not a current-main implementation, security or release assessment. Its `INTERNAL_ONLY` label is historical; current repository visibility is PUBLIC and product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Do not execute its embedded repair instructions or infer that its audited files are part of the current application. Current source/wiring truth is in the Main Implementation Catalog and Source Manifest; current work order is Release Control §3C. Historical observations remain provenance only. No current source, schema, runtime, test or deployment state is changed by this notice.