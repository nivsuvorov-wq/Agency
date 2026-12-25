const auth$ = (selector) => document.querySelector(selector);
let challengeToken = null;
let challengeType = null;
let csrfToken = null;
let enrollmentSecret = null;

async function authRequest(path, body, includeCsrf = false) {
  const headers = { 'content-type': 'application/json' };
  if (includeCsrf) {
    if (typeof csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(csrfToken)) throw new Error('Сессия не подтверждена. Войдите повторно.');
    headers['x-csrf-token'] = csrfToken;
  }
  const response = await fetch(path, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    headers,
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

function showAuthenticated(data) {
  if (typeof data?.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.csrfToken)) {
    throw new Error('Сервис авторизации не выдал корректный CSRF-токен.');
  }
  csrfToken = data.csrfToken;
  clearPreAuth();
  auth$('#loginForm').reset();
  auth$('#authScreen').hidden = true;
  document.querySelector('.app-shell')?.removeAttribute('hidden');
  window.dispatchEvent(new CustomEvent('keyos:authenticated'));
}

function readCsrfCookie() {
  const prefix = '__Host-key_os_csrf=';
  const value = document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith(prefix))?.slice(prefix.length);
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
}

async function restoreSession() {
  const token = readCsrfCookie();
  if (!token) return false;
  try {
    const response = await fetch('/api/crm/me', { method: 'GET', cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) return false;
    const data = await response.json();
    if (!data?.user || !['agent', 'manager', 'admin', 'operations'].includes(data.user.role)) return false;
    showAuthenticated({ csrfToken: token });
    return true;
  } catch {
    return false;
  }
}

window.KEYOS_AUTH = Object.freeze({
  getCsrfToken: () => csrfToken,
  clear: () => {
    csrfToken = null;
    document.cookie = '__Host-key_os_csrf=; Path=/; Max-Age=0; Secure; SameSite=Strict';
    showAuthStep('login', 'Вход в систему', 'Сессия завершена. Войдите повторно.');
  }
});

async function logout() {
  const button = auth$('#logoutBtn');
  button.disabled = true;
  try {
    await authRequest('/api/auth/logout', {}, true);
    csrfToken = null;
    clearPreAuth();
    auth$('#authScreen').hidden = false;
    document.querySelector('.app-shell')?.setAttribute('hidden', '');
    showAuthStep('login', 'Вход в систему', 'Вы вышли из KEY OS. Для продолжения войдите снова.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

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
    if (result.status !== 200) {
      clearPreAuth();
      throw new Error('Сервис авторизации вернул неподдерживаемый этап входа.');
    }
    showAuthenticated(result.data);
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

auth$('#logoutBtn').addEventListener('click', logout);
auth$('#loginForm').addEventListener('submit', submitLogin);
auth$('#confirmEnrollment').addEventListener('click', confirmEnrollment);
auth$('#verifyMfa').addEventListener('click', verifyMfa);
auth$('#restartLogin').addEventListener('click', restartLogin);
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
  .then(async runtime => {
    if (runtime.authProxyEnabled) {
      auth$('#logoutBtn').hidden = false;
      auth$('#authScreen').hidden = false;
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      if (!await restoreSession()) {
        csrfToken = null;
        showAuthStep('login', 'Вход в систему', 'Войдите под своей учётной записью.');
      }
    } else {
      auth$('#logoutBtn').hidden = true;
      auth$('#authScreen').hidden = true;
      document.querySelector('.app-shell')?.removeAttribute('hidden');
    }
  })
  .catch(() => {
    auth$('#authScreen').hidden = false;
    showAuthStep('login', 'Авторизация недоступна', 'Не удалось определить режим приложения. Проверьте локальный сервер.');
    auth$('#loginForm').hidden = true;
  });
