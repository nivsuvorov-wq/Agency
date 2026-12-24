# KEY OS V46.8 — повторный аудит после исправлений (раунд 2)

Объект: `KEY_OS_V46_8_AUDIT_FIX.zip` (исправления Codex, отчёт `AUDIT_FIX_REPORT_2026-10-23.md`).
Статус релиза остаётся `INTERNAL_ONLY`. Предыдущее задание: `KEY_OS_V46_8_AUDIT_FIX_TASK.md`. Идентификаторы D-, C- и N- из него сохраняются, новые обозначены R-.

Методика: инструкции из `skill_tester.md` (проверка на деле, статусы доказательств, серьёзность и приоритет отдельно) и из набора `skills-main` (воспроизводимый цикл проверки, ревью по двум осям «стандарты» и «соответствие заданию», словарь модулей и швов, регрессионный тест до исправления). Что запускалось, указано у каждого пункта. Живой PostgreSQL, браузер, микрофон и внешний API распознавания мне недоступны.

## 1. Итог

- Проверены все исправления из заданных разделов A и B. Из них **подтверждены D-01, D-02, D-03, D-12**; **частично** D-04, D-08, D-10; **в рабочем коде не действуют D-05 и D-06** (причина в R-01).
- Найдено новых дефектов: 1 высокий (R-01), 3 средних (R-02, R-03, R-04), 2 низких (R-05, R-06).
- Главная находка R-01: в новом `server/src/server.mjs` вместо исправленного `repository.mjs` осталась встроенная копия старой логики приёма заявок. Все 62 серверных теста при этом проходят, потому что ни один не запускает `server.mjs`.
- Дефекты ядра (C-01…C-12) и N-01…N-03 в этот раунд не входили. Я повторно запустил скрипты воспроизведения: все они по-прежнему воспроизводятся, регрессий нет.
- Критических (Critical) дефектов нет. R-01 станет критическим для приёма заявок, если применить миграцию 007 при текущем `server.mjs`.

## 2. Проверка прежних дефектов

| ID | Результат | Чем подтверждено |
|---|---|---|
| D-01 | Исправлено | Реальный `server.mjs` с заглушкой `pg`: обрыв загрузки вебхука, обрыв загрузки аудио, обрыв посреди заголовков, битый `Content-Length` — процесс жив, `/health` отвечает 200. Тело 300 КБ: клиент получает 413. Подписанный вебхук: 202. Неверная подпись: 401. |
| D-02 | Исправлено | Тесты берут релиз из `manifest.json` через `tests/_release_path.cjs`. Ссылок на `v46_7` в `tests/*.cjs` нет. Добавлен `test_voice_controller_cloud.cjs`. Ограничение: см. R-01 (тесты не проверяют сборку `server.mjs`). |
| D-03 | Исправлено | Абсолютных путей в `tests` и `server/tests` нет. `npm test` из корня завершился с кодом 0 за 18 секунд, серверных тестов 62 из 62, облачный клиент и голосовой анализ выполнены. «Плавающий» сбой, о котором пишет Codex: на `test_event_result_sheet.cjs` 25 прогонов подряд и 20 параллельных (под нагрузкой) прошли без сбоев, воспроизвести не удалось. Статус «не воспроизведено, причина неизвестна». |
| D-04 | Исправлено частично | Мои сценарии A, B, C проходят (живых дорожек 0, состояние `idle`, один поток). Остаток: R-02. |
| D-05 | В рабочем коде не действует | Миграция 007, предварительная проверка, правило в `repository.mjs` и клиентское правило написаны корректно (прочитаны, миграция не выполнялась). Реальный `server.mjs` их не использует: R-01. |
| D-06 | В рабочем коде не действует | Логика в `repository.mjs` верная (заполненные поля не перезаписываются, расхождения пишутся в `raw_metadata.contactConflicts`). Реальный `server.mjs` по-прежнему перезаписывает поля: R-01. |
| D-07 | Задокументировано | В `AUTHORIZATION_DECISION_REGISTER_V46_8.md` добавлена запись AUTH-15. Решение владельца ожидается. |
| D-08 | Реализовано, есть риск | Порядок `(received_at, lead_id)` и `(created_at, id)`, составной курсор. Риск потери строк на границе страницы: R-04. |
| D-09 | Не менялось (вне задания) | Индекс 008 не закрывает вопрос: R-05. |
| D-10 | Реализовано частично | Резервная копия и предупреждение работают. Остаток: R-03. |
| D-12 | Исправлено | Проверка UUID для `contactId`, `actorId`, `leadId`, `assignedTo` присутствует (`crm-repository.mjs`, строки 10–13). |
| D-11, D-13…D-16 | Не менялось (вне задания) | — |

## 3. Новые дефекты

### R-01 (High, P0) Рабочий `server.mjs` обходит исправленный репозиторий

- **Файл:** `server/src/server.mjs`, строки 13–82. В исходном архиве было `import { createLeadRepository } from './repository.mjs'` и `const repository = createLeadRepository(pool)`. В исправленном архиве этого импорта нет, вместо него встроенная копия `acceptLead` со старой логикой.
- **Статус:** Confirmed, воспроизведено запуском (приложение Д.1).
- **Результат:** тестовый вебхук с телефоном `8 (900) 123-45-67` через реальный `server.mjs` отправляет в БД `phone_key = 89001234567`, а по правилу D-05 должно быть `9001234567`. Встроенный `UPDATE key_contacts` по-прежнему перезаписывает имя, телефон и e-mail присланными значениями (D-06). Блокировок на идентичность (advisory lock) и обработки конфликта контактов во встроенной копии нет.
- **Влияние:**
  - Без миграции 007: D-05 и D-06 не исправлены в рабочем коде, хотя в отчёте указаны как «реализовано».
  - После применения миграции 007: колонка `phone_key` в БД считается по новому правилу (10 цифр), а сервер ищет по старому (11 цифр). Поиск существующего контакта не находит, сервер вставляет нового, и уникальный индекс отклоняет вставку (код 23505). Во встроенной копии этот код не обрабатывается: ответ 503 «повторить». Повторная заявка от постоянного клиента не принимается, провайдер форм повторяет запрос.
  - Тесты зелёные, потому что `repository.test.mjs` и `postgres-acceptance.mjs` импортируют `repository.mjs` напрямую, а `http-server.test.mjs` проверяет только фабрику сервера.
- **Что сделать:**
  1. Вернуть `import { createLeadRepository } from './repository.mjs'` и `const repository = createLeadRepository(pool)`. Встроенную копию удалить.
  2. Добавить тест на сборку: запустить `server.mjs` с заглушкой `pg` (как в приложении Д.1) или вынести сборку в функцию `createApp({ pool, env })` и импортировать её в тесте. Тест проверяет, что телефон `8 (900) 123-45-67` даёт параметр `9001234567` и что используется `repository.mjs`.
  3. Проверка в `schema.test.mjs`: в `server.mjs` нет строк `phone_key=` и `UPDATE key_contacts` (чтобы логика не появлялась в двух местах).
  4. До исправления миграцию 007 не применять ни в одной среде.
- **Критерии приёмки:** скрипт Д.1 печатает `["9001234567"]`; `npm test` проходит; новый тест падает на версии с встроенной копией и проходит после исправления.

### R-02 (Medium, P1) Остаточная утечка микрофона: «Очистить» во время записи

- **Файл:** `core/KEY_OS_Core_Base.jsx`, функция `clear` голосового контроллера (около строки 8315): `cloudRecorder = null` без остановки записи.
- **Статус:** Confirmed, воспроизведено (приложение Д.2, использует тестовое окружение проекта).
- **Результат:** запись идёт (1 живая дорожка), `clear()` → статус `idle`, но живых дорожек всё ещё 1. Следующий `start()` открывает второй поток (всего 2 живых), после `stop()` остаётся 1 живая дорожка. Индикатор микрофона горит при статусе «не записывает».
- **Что сделать:** в облачном клиенте добавить метод `cancel()` (остановка рекордера и дорожек без отправки на распознавание, сброс состояния, `onComplete`). `clear()` вызывает `cloudRecorder.cancel()` перед обнулением. Остановку распознавания в обычном режиме (`recognition.abort()`) проверить так же.
- **Критерии приёмки:** скрипт Д.2 печатает 0 живых дорожек после `clear()` и после `stop()`; добавить этот сценарий в `tests/test_voice_controller_cloud.cjs`; остальные сценарии записи не меняются.

### R-03 (Medium, P2) Резервная копия может не создаться, а исходные данные всё равно затираются

- **Файл:** `core/KEY_OS_Core_Base.jsx`, `backupUnreadable` и хук `useKEYPrototypeCollectionV459` (строки около 5122–5180).
- **Статус:** Confirmed по коду; в браузере не запускалось.
- **Проблема:** при нечитаемой записи копия пишется в тот же `localStorage`. Если место закончилось (ровно тот случай, из-за которого запись могла стать нечитаемой), `setItem` падает, `backupKey = null`, предупреждение пишет «резервная копия не подтверждена». Флаг `skipFirstWrite` пропускает только первый запуск эффекта: он сам меняет состояние, эффект запускается ещё раз (зависимость `skipFirstWrite`) и записывает значение по умолчанию поверх исходной записи. Без копии данные потеряны, предупреждение приходит уже после этого.
- **Что сделать:** если резервная копия не подтверждена, не записывать значение по умолчанию в эту коллекцию (режим «только чтение»), пока пользователь не подтвердит замену или не скачает данные. Дополнительно: кнопка «Скачать резервную копию» до замены; старые копии `…:backup:…` ограничить по числу (например 3 последних) и удалять.
- **Критерии приёмки:** тест с `setItem`, бросающим `QuotaExceededError`: исходная запись в `localStorage` не изменилась после монтирования и после нескольких обновлений состояния; при успешной копии поведение прежнее.

### R-04 (Medium, P2) Составной курсор теряет микросекунды: возможен пропуск строк на границе страницы

- **Файлы:** `server/src/lead-scope-repository.mjs` (строки 33–35), `task-scope-repository.mjs` (строки 55–57), `crm-http.mjs` (`parseCursor`, строки 14–19).
- **Статус:** Likely (по коду; требует проверки на PostgreSQL).
- **Проблема:** `created_at` у задач заполняется `DEFAULT now()` с точностью до микросекунд. Драйвер возвращает `Date` с точностью до миллисекунд, клиент строит курсор из него. Условие `(created_at, id) < ($ts_ms, $id)` для строки с `created_at = 12:00:00.123456` сравнивает её с `12:00:00.123000`: эта строка и все строки той же миллисекунды с меньшими микросекундами признаются «не меньше курсора» и исключаются из следующей страницы, то есть пропускаются. Особенно заметно для строк, созданных одной транзакцией (`now()` у них одинаков). Ответ API содержит только `items`, поля `nextCursor` нет, формат `ISO|UUID` нигде не описан.
- **Что сделать:** формировать курсор в SQL с микросекундами (`to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`) и принимать обратно строкой, либо хранить `created_at` с округлением до миллисекунд (`date_trunc('milliseconds', now())` по умолчанию). Добавить в ответ поле `nextCursor` и описать формат в `server/README.md`.
- **Критерии приёмки:** тест в `postgres-acceptance.mjs`: три задачи с одинаковой миллисекундой и разными микросекундами, `limit=1`, обход всех страниц возвращает каждую задачу ровно один раз, без пропусков и повторов. Выполнить на реальной PostgreSQL 16 (я его запустить не смог).

### R-05 (Low, P3) Индекс 008 не закрывает вопрос с производительностью задач

- **Файл:** `server/sql/008_scope_list_order_indexes.sql`.
- **Статус:** Hypothesis.
- **Проблема:** индекс `key_tasks(created_at DESC, id DESC)` помогает сортировке без фильтра, а запрос задач агента фильтрует через `key_leads.responsible_user_id` и связь `key_tasks.lead_id`. Индекса на `key_tasks(lead_id, …)` по-прежнему нет (D-09 остаётся открытым). Название и комментарий («supporting indexes for ordering») могут создать ложное впечатление, что вопрос закрыт.
- **Что сделать:** проверить `EXPLAIN (ANALYZE, BUFFERS)` на тестовой БД с реалистичным объёмом; при необходимости заменить на `key_tasks(lead_id, created_at DESC, id DESC)`. Результаты приложить.

### R-06 (Low, P3) Персональные данные в `raw_metadata.contactConflicts`

- **Файл:** `server/src/repository.mjs`, блок `contactConflicts`.
- **Статус:** Confirmed по коду (вывод о влиянии предварительный).
- **Проблема:** при расхождении данных в `key_leads.raw_metadata` сохраняются и прежние, и присланные значения имени, телефона и e-mail. Это дублирует персональные данные в служебном поле лида: сложнее выполнять запросы на удаление и ограничения хранения.
- **Что сделать:** хранить только названия полей с расхождением и признак «нужна проверка», а значения брать из контакта и лида при ручной проверке; либо вынести в отдельную таблицу очереди проверки с понятным сроком хранения. Решение по хранению принимает владелец.

## 4. Качество поставки (замечания к оформлению)

- В корне проекта остались служебные файлы прогонов: `TESTS_INDIVIDUAL_FINAL.txt`, `TEST_OUTPUT_ROOT_NPM_TEST_TIMEOUT.txt`, `TEST_OUTPUT_ROOT_NPM_TEST_TIMEOUT_RETRY.txt`, `TEST_OUTPUT_ROOT_NPM_TEST_FINAL_2026-10-23.txt`, `POSTGRES_ACCEPTANCE_NOT_RUN_2026-10-23.txt`. Перенести в `audit/` или удалить из поставки.
- Отчёт `AUDIT_FIX_REPORT_2026-10-23.md` честно указывает, что PostgreSQL не запускался и что цепочка `npm test` ранее зависала. Но D-05 и D-06 там названы «Implemented». После R-01 формулировка должна быть «реализовано в `repository.mjs`, не подключено к `server.mjs`».
- Контрольная сумма релиза в отчёте (`fd7a6697…`, 524 781 байт) совпадает с файлом и с `manifest.json`.

## 5. Что остаётся из прежнего задания

Не входило в задание Codex и по-прежнему воспроизводится (подтверждено повторным запуском скриптов из приложений В и Г прежнего файла): C-01 (ложное закрытие клиента, 4 из 5 фраз), C-02 (`postMessage` без проверки источника, 0 проверок `origin` в файле), C-03 (`NOW = "18:15"` и зашитые даты `2026-09-01`), C-04 (переходы состояний), C-05 (SLA), C-06 (прогноз), C-07 (перерисовка раз в секунду), C-08 (доступность), N-01 (вопросы исполняются как команды), N-02 (приём неизвестных событий; фазз прежний: 884 нестроковых типа, 1182 «выигран» без события), N-03 (цепочка потери данных).

Рекомендуемый порядок следующего раунда:
1. R-01 (до любых миграций).
2. R-02.
3. C-01, C-02, C-03, N-01 (высокие, сначала проверки по таблицам тестов из первого файла).
4. R-03, R-04 и решения владельца по C-04, C-06, D-07.
5. Остальное: C-05, C-07, C-08, N-02, N-03, R-05, R-06.

## 6. Не проверено

Приёмочные тесты PostgreSQL, применение миграций 007 и 008, `EXPLAIN` на реальных данных, реальные браузер и микрофон, провайдер распознавания речи, нагрузочные проверки; ядро по-прежнему прочитано построчно менее чем на 10 % (см. раздел «Не проверено» прежнего файла). Построчно проверены в этом раунде: `http-server.mjs`, `server.mjs`, `repository.mjs`, миграции 007 и 008, `lead-scope-repository.mjs`, `06_voice_cloud_client_v46_8.js`, разность `core/KEY_OS_Core_Base.jsx` относительно исходного архива (162 строки).

---

## Приложение Д.1. Воспроизведение R-01

Положить в `server/`. Заглушка `pg` нужна только потому, что у меня нет базы; при проверке у себя можно использовать мок-пул. Файл `node_modules/pg/index.js`:

```js
const fs=require('fs');
const log=(q,p)=>fs.appendFileSync(process.env.PG_LOG||'/tmp/pg.log',JSON.stringify({q:String(q).replace(/\s+/g,' ').slice(0,170),p})+'\n');
class Client{ async query(q,p){ log(q,p); const s=String(q);
  if(/RETURNING id/.test(s)) return {rows:[{id:'11111111-1111-4111-8111-111111111111'}],rowCount:1};
  if(/RETURNING lead_id/.test(s)) return {rows:[{lead_id:'22222222-2222-4222-8222-222222222222'}],rowCount:1};
  return {rows:[],rowCount:0}; } release(){} }
class Pool{ async connect(){return new Client();} async query(q,p){return new Client().query(q,p);} async end(){} }
module.exports={Pool};
```

Файл `server/proof_phone.mjs`:

```js
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
fs.writeFileSync('/tmp/pg.log','');
const env={...process.env,DATABASE_URL:'postgres://x',FORM_WEBHOOK_SECRET:'s3cret',INTERNAL_API_TOKEN:'t',PORT:'18788',HOST:'127.0.0.1',PGSSL:'disable',PG_LOG:'/tmp/pg.log'};
const srv=spawn('node',['src/server.mjs'],{env,stdio:['ignore','pipe','pipe']});
let err='';srv.stderr.on('data',d=>err+=d);
await new Promise(r=>setTimeout(r,900));
async function send(phone,id){
  const body=JSON.stringify({submissionId:id,phone,name:'Иван',email:''});
  const sig=createHmac('sha256','s3cret').update(body).digest('hex');
  const r=await fetch('http://127.0.0.1:18788/webhooks/forms/external-form',{method:'POST',headers:{'content-type':'application/json','x-key-signature':sig},body});
  return r.status;
}
const st=await send('8 (900) 123-45-67','sub-1');
console.log('webhook status:',st);
const lines=fs.readFileSync('/tmp/pg.log','utf8').trim().split('\n').map(JSON.parse);
const lookup=lines.find(l=>/phone_key/.test(l.q));
console.log('SQL поиска контакта по телефону :',lookup?.q);
console.log('параметр phone_key, отправленный сервером:',JSON.stringify(lookup?.p));
console.log('ожидаемое по правилу D-05 (последние 10 цифр): ["9001234567"]');
const upd=lines.find(l=>/UPDATE key_contacts|INSERT INTO key_contacts/.test(l.q));
console.log('запись контакта:',upd?.q.slice(0,110));
srv.kill(); if(err) console.log('stderr:',err.slice(0,200));
```

Фактический результат на исправленном архиве:

```
webhook status: 202
SQL поиска контакта по телефону : SELECT id, first_touch, last_paid_touch FROM key_contacts WHERE phone_key=$1 LIMIT 1
параметр phone_key, отправленный сервером: ["89001234567"]
ожидаемое по правилу D-05 (последние 10 цифр): ["9001234567"]
запись контакта: INSERT INTO key_contacts (name, phone, email, first_touch, last_paid_touch, created_at, updated_at) VALUES ($1
```

## Приложение Д.2. Воспроизведение R-02

Положить в `tests/zz_mic_controller_clear.cjs`, запускать `node tests/zz_mic_controller_clear.cjs` из корня проекта (использует `tests/_release_path.cjs` и ту же схему запуска, что `test_voice_controller_cloud.cjs`).

```js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');
const jsx = fs.readFileSync(releasePath, 'utf8');
const transpiled = ts.transpileModule(jsx, {
  fileName: releaseFileName, reportDiagnostics: true,
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
});
assert.equal((transpiled.diagnostics || []).length, 0, 'active release must transpile before cloud-controller tests');

const React = {
  createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'),
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useRef: current => ({ current }), useMemo: fn => fn()
};
const icons = new Proxy({}, { get: () => () => null });

function makeContext({ cloudEnabled, getUserMedia, SpeechRecognition } = {}) {
  let recorderInstance;
  class FakeMediaRecorder {
    static isTypeSupported(type) { return type === 'audio/webm;codecs=opus'; }
    constructor(stream, options) { this.stream = stream; this.mimeType = options.mimeType; this.state = 'inactive'; recorderInstance = this; }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob(['audio'], { type: this.mimeType }) });
      this.onstop?.();
    }
  }
  const window = {
    KEYVoiceCloudConfig: { enabled: Boolean(cloudEnabled), getAuthHeaders: async () => ({ 'x-test-session': 'test' }) },
    __KEY_CRM_STATE__: { clients: [], tasks: [] },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  };
  if (SpeechRecognition) window.SpeechRecognition = SpeechRecognition;
  const context = {
    window, document: {}, console, React, MediaRecorder: FakeMediaRecorder,
    navigator: { mediaDevices: { getUserMedia: getUserMedia || (async () => ({ getTracks: () => [{ stop() {} }] })) } },
    Blob, FormData, fetch: async () => ({ ok: true, status: 200, json: async () => ({ text: 'Клиент хочет квартиру.' }) }),
    require: name => name === 'react' ? Object.assign({ default: React }, React) : name === 'lucide-react' ? icons : (() => { throw new Error(`Unexpected module: ${name}`); })(),
    exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout, setImmediate,
    performance: { now: () => 0 }
  };
  vm.createContext(context);
  vm.runInContext(transpiled.outputText + '\nglobalThis.__VOICE_API__ = window.KEYVoiceInput;', context, { timeout: 20000 });
  return { context, api: context.__VOICE_API__, getRecorder: () => recorderInstance };
}


(async () => {
  let live=0, opened=0;
  const gum=async()=>{opened++;live++;let s=false;return{getTracks:()=>[{stop(){if(!s){s=true;live--;}}}]};};
  const cloud=makeContext({cloudEnabled:true,getUserMedia:gum});
  const ctl=cloud.api.create({});
  const tick=()=>new Promise(r=>setTimeout(r,15));
  ctl.start(); await tick();
  console.log('запись идёт: статус',ctl.getState().status,'| живых дорожек',live);
  ctl.clear(); await tick();                         // пользователь нажимает «Очистить» во время записи
  console.log('после clear() во время записи: статус',ctl.getState().status,'| живых дорожек',live,'(ожидается 0)');
  ctl.start(); await tick();                         // и снова начинает запись
  console.log('после нового start(): открыто потоков',opened,'| живых дорожек',live,'(ожидается 1 из 1... если >1, первая запись осталась включённой)');
  ctl.stop(); await tick(); await tick();
  console.log('после stop(): живых дорожек',live,'(ожидается 0) | статус',ctl.getState().status);
})();
```

Фактический результат до исправления:

```
запись идёт: статус listening | живых дорожек 1
после clear() во время записи: статус idle | живых дорожек 1 (ожидается 0)
после нового start(): открыто потоков 2 | живых дорожек 2 (ожидается 1 из 1... если >1, первая запись осталась включённой)
после stop(): живых дорожек 1 (ожидается 0) | статус ready
```


## Current repository/product provenance notice — 2026-12-24 (G155)

This report is a dated audit of the named October 2026 ZIP/candidate artifact, not a current-main implementation, security or release assessment. Its `INTERNAL_ONLY` label is historical; current repository visibility is PUBLIC and product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Do not execute its embedded repair instructions or infer that its audited files are part of the current application. Current source/wiring truth is in the Main Implementation Catalog and Source Manifest; current work order is Release Control §3C. Historical observations remain provenance only. No current source, schema, runtime, test or deployment state is changed by this notice.