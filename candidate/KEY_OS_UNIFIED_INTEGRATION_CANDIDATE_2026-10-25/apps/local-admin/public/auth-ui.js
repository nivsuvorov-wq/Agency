const auth$ = (selector) => document.querySelector(selector);
let challengeToken = null;
let challengeType = null;
let csrfToken = null;
let enrollmentSecret = null;

async function authRequest(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok && response.status !== 202) {
    const messages = {
      invalid_credentials: 'Логин или пароль неверны.',
      too_many_attempts: 'Слишком много попыток. Подождите перед повторным входом.',
      invalid_challenge: 'Шаг авторизации истёк. Начните вход заново.',
      invalid_or_expired_code: 'Код неверен или срок настройки истёк.',
      authentication_temporarily_unavailable: 'Сервис авторизации временно недоступен.'
    };
    throw new Error(messages[data.error] || 'Не удалось выполнить запрос. Попробуйте ещё раз.');
  }
  return { status: response.status, data };
}

function showAuthStep(step, title, description) {
  auth$('#loginForm').hidden = step !== 'login';
  auth$('#enrollmentPanel').hidden = step !== 'enrollment';
  auth$('#verifyPanel').hidden = step !== 'verify';
  auth$('#authenticatedPanel').hidden = step !== 'authenticated';
  auth$('#restartLogin').hidden = !['enrollment', 'verify'].includes(step);
  auth$('#authTitle').textContent = title;
  auth$('#authDescription').textContent = description;
  auth$('#authError').textContent = '';
}

function clearPreAuth() {
  challengeToken = null;
  challengeType = null;
  enrollmentSecret = null;
  auth$('#totpSecret').value = '';
  auth$('#enrollmentCode').value = '';
  auth$('#loginCode').value = '';
}

const CSRF_COOKIE = '__Host-key_os_csrf';
const CSRF_COOKIE_MAX_AGE = 604800;

function readCsrfCookie() {
  const prefix = CSRF_COOKIE + '=';
  const matches = document.cookie.split(';').map(value => value.trim()).filter(value => value.startsWith(prefix));
  if (matches.length !== 1) return null;
  const token = matches[0].slice(prefix.length);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

function writeCsrfCookie(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new Error('Сервис авторизации не выдал корректный CSRF-токен.');
  }
  document.cookie = CSRF_COOKIE + '=' + token +
    '; Path=/; Max-Age=' + CSRF_COOKIE_MAX_AGE + '; Secure; SameSite=Strict';
}

function clearCsrfCookie() {
  document.cookie = CSRF_COOKIE + '=; Path=/; Max-Age=0; Secure; SameSite=Strict';
}

function showAuthenticated(data) {
  if (typeof data?.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.csrfToken)) {
    throw new Error('Сервис авторизации не выдал корректный CSRF-токен.');
  }
  csrfToken = data.csrfToken;
  writeCsrfCookie(csrfToken);
  clearPreAuth();
  auth$('#loginForm').reset();
  auth$('#authScreen').hidden = true;
  auth$('#logoutBtn').hidden = false;
  document.querySelector('.app-shell')?.removeAttribute('hidden');
  window.dispatchEvent(new CustomEvent('keyos:authenticated'));
}

window.KEYOS_AUTH = Object.freeze({
  getCsrfToken: () => csrfToken,
  clear: () => { csrfToken = null; }
});

async function beginEnrollment() {
  const result = await authRequest('/api/auth/mfa/enrollment/start', { challengeToken });
  let uri;
  try { uri = new URL(result.data.otpauthUri); } catch { throw new Error('Сервис вернул некорректные данные настройки MFA.'); }
  if (uri.protocol !== 'otpauth:' || uri.hostname !== 'totp') throw new Error('Сервис вернул некорректную ссылку настройки MFA.');
  enrollmentSecret = uri.searchParams.get('secret');
  if (!enrollmentSecret || !/^[A-Z2-7]{16,128}$/.test(enrollmentSecret)) throw new Error('Не удалось прочитать секрет настройки MFA.');
  auth$('#totpSecret').value = enrollmentSecret;
  showAuthStep('enrollment', 'Защитите учётную запись', 'Пароль принят. Теперь подключите приложение-аутентификатор и подтвердите код.');
}

async function submitLogin(event) {
  event.preventDefault();
  const button = auth$('#loginSubmit');
  const username = auth$('#authUsername').value.trim();
  const password = auth$('#authPassword').value;
  button.disabled = true;
  auth$('#authError').textContent = '';
  try {
    const result = await authRequest('/api/auth/login', { username, password });
    auth$('#authPassword').value = '';
    if (result.status === 202) {
      challengeToken = result.data.challengeToken;
      challengeType = result.data.challengeType;
      if (typeof challengeToken !== 'string' || !['mfa_enrollment', 'mfa_login'].includes(challengeType)) {
        clearPreAuth();
        throw new Error('Сервис авторизации вернул некорректный этап входа.');
      }
      if (challengeType === 'mfa_enrollment') await beginEnrollment();
      else showAuthStep('verify', 'Подтвердите вход', 'Введите одноразовый код из приложения-аутентификатора.');
    } else {
      showAuthenticated(result.data);
    }
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function confirmEnrollment() {
  const button = auth$('#confirmEnrollment');
  const code = auth$('#enrollmentCode').value.trim();
  if (!/^\d{6,8}$/.test(code)) { auth$('#authError').textContent = 'Введите код из 6 или 8 цифр.'; return; }
  button.disabled = true;
  auth$('#authError').textContent = '';
  try {
    await authRequest('/api/auth/mfa/enrollment/confirm', { challengeToken, code });
    clearPreAuth();
    auth$('#loginForm').reset();
    showAuthStep('login', 'MFA настроена', 'Теперь войдите ещё раз: пароль и код из приложения подтвердят создание сессии.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function verifyMfa() {
  const button = auth$('#verifyMfa');
  const code = auth$('#loginCode').value.trim();
  if (!/^\d{6,8}$/.test(code)) { auth$('#authError').textContent = 'Введите код из 6 или 8 цифр.'; return; }
  button.disabled = true;
  auth$('#authError').textContent = '';
  try {
    const result = await authRequest('/api/auth/mfa/verify', { challengeToken, code });
    showAuthenticated(result.data);
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function restartLogin() {
  clearPreAuth();
  auth$('#loginForm').reset();
  showAuthStep('login', 'Вход в систему', 'Войдите под своей учётной записью.');
}

auth$('#loginForm').addEventListener('submit', submitLogin);
auth$('#confirmEnrollment').addEventListener('click', confirmEnrollment);
auth$('#verifyMfa').addEventListener('click', verifyMfa);
auth$('#restartLogin').addEventListener('click', restartLogin);
async function logout() {
  const button = auth$('#logoutBtn');
  const status = auth$('#logoutStatus');
  const token = csrfToken;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    status.textContent = 'Сессия не подтверждена. Обновите страницу.';
    return;
  }
  button.disabled = true;
  status.textContent = '';
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-csrf-token': token },
      body: '{}'
    });
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok || data.ok !== true) {
      throw new Error(data.error || 'Не удалось завершить сеанс.');
    }
    csrfToken = null;
    clearCsrfCookie();
    window.location.reload();
  } catch (error) {
    status.textContent = error.message || 'Не удалось завершить сеанс.';
  } finally {
    button.disabled = false;
  }
}

auth$('#logoutBtn').addEventListener('click', logout);

auth$('#copySecret').addEventListener('click', async () => {
  if (!enrollmentSecret) return;
  try {
    await navigator.clipboard.writeText(enrollmentSecret);
    auth$('#authError').textContent = 'Секрет скопирован. Храните его в безопасном месте.';
  } catch {
    auth$('#authError').textContent = 'Не удалось скопировать. Выделите секрет и скопируйте вручную.';
  }
});

fetch('/api/runtime', { cache: 'no-store' })
  .then(response => response.ok ? response.json() : Promise.reject(new Error('runtime_unavailable')))
  .then(runtime => {
    auth$('#logoutBtn').hidden = true;
    if (runtime.authProxyEnabled) {
      auth$('#authScreen').hidden = false;
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      showAuthStep('login', 'Вход в систему', 'Войдите под своей учётной записью.');
      const restoredToken = readCsrfCookie();
      if (restoredToken) {
        fetch('/api/crm/me', { cache: 'no-store', credentials: 'same-origin' })
          .then(response => response.ok ? response.json() : Promise.reject(new Error('session_expired')))
          .then(() => showAuthenticated({ csrfToken: restoredToken }))
          .catch(() => {
            csrfToken = null;
            clearCsrfCookie();
            showAuthStep('login', 'Вход в систему', 'Сессия истекла. Войдите снова.');
          });
      } else {
        clearCsrfCookie();
      }
    } else {
      // Fail closed while protected auth/CRM handlers are intentionally unmounted.
      auth$('#authScreen').hidden = false;
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      showAuthStep(
        'login',
        'Авторизация временно отключена',
        'Защищённые маршруты Event Core намеренно отключены до завершения security acceptance.'
      );
      auth$('#loginForm').hidden = true;
      auth$('#authError').textContent = 'Рабочее пространство недоступно. Демонстрационный режим не запускается.';
    }
  })
  .catch(() => {
    auth$('#logoutBtn').hidden = true;
    auth$('#authScreen').hidden = false;
    showAuthStep('login', 'Авторизация недоступна', 'Не удалось определить режим приложения. Проверьте локальный сервер.');
    auth$('#loginForm').hidden = true;
  });
