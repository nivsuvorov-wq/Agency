const auth$ = (selector) => document.querySelector(selector);
let csrfToken = null;

async function authRequest(path, body, includeCsrf = false) {
  const headers = { 'content-type': 'application/json' };
  if (includeCsrf) {
    if (typeof csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(csrfToken)) {
      throw new Error('Сессия не подтверждена. Войдите повторно.');
    }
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
  if (!response.ok) {
    const messages = {
      invalid_credentials: 'Логин или пароль неверны.',
      too_many_attempts: 'Слишком много попыток. Подождите перед повторным входом.',
      authentication_temporarily_unavailable: 'Сервис авторизации временно недоступен.',
      request_integrity_rejected: 'Запрос не прошёл проверку безопасности. Обновите страницу и войдите снова.',
      invalid_or_expired_link: 'Временный пароль недействителен или срок его действия истёк. Обратитесь к администратору.',
      password_policy_rejected: 'Пароль не соответствует требованиям безопасности. Используйте не менее 12 символов и другой пароль.',
      too_many_requests: 'Слишком много попыток. Подождите и повторите позже.'
    };
    throw new Error(messages[data.error] || 'Не удалось выполнить запрос. Попробуйте ещё раз.');
  }
  return { status: response.status, data };
}

function showLogin(title = 'Вход в систему', description = 'Войдите под своей учётной записью.') {
  auth$('#crmWorkspace')?.setAttribute('hidden', '');
  auth$('#loginForm').hidden = false;
  auth$('#credentialForm').hidden = true;
  auth$('#credentialForm').reset();
  auth$('#showActivation').hidden = false;
  auth$('#authenticatedPanel').hidden = true;
  auth$('#authTitle').textContent = title;
  auth$('#authDescription').textContent = description;
  auth$('#authError').textContent = '';
}

function showAuthenticated(data) {
  if (typeof data?.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.csrfToken)) {
    throw new Error('Сервис авторизации не выдал корректный CSRF-токен.');
  }
  csrfToken = data.csrfToken;
  auth$('#loginForm').reset();
  auth$('#authScreen').hidden = true;
  document.querySelector('.app-shell')?.setAttribute('hidden', '');
  auth$('#crmWorkspace')?.removeAttribute('hidden');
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
    const response = await fetch('/api/crm/me', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin'
    });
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
    auth$('#authScreen').hidden = false;
    document.querySelector('.app-shell')?.setAttribute('hidden', '');
    auth$('#crmWorkspace')?.setAttribute('hidden', '');
    window.dispatchEvent(new CustomEvent('keyos:logout'));
    showLogin('Вход в систему', 'Сессия завершена. Войдите повторно.');
  }
});

async function logout(button) {
  if (button) button.disabled = true;
  try {
    await authRequest('/api/auth/logout', {}, true);
    csrfToken = null;
    auth$('#authScreen').hidden = false;
    document.querySelector('.app-shell')?.setAttribute('hidden', '');
    auth$('#crmWorkspace')?.setAttribute('hidden', '');
    window.dispatchEvent(new CustomEvent('keyos:logout'));
    showLogin('Вход в систему', 'Вы вышли из KEY OS. Для продолжения войдите снова.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    if (button) button.disabled = false;
  }
}

function showActivationForm() {
  auth$('#loginForm').hidden = true;
  auth$('#credentialForm').hidden = false;
  auth$('#showActivation').hidden = true;
  auth$('#authTitle').textContent = 'Первый вход';
  auth$('#authDescription').textContent = 'Введите временный пароль от администратора и установите собственный постоянный пароль.';
  auth$('#authError').textContent = '';
  auth$('#activationToken').focus();
}

async function submitActivation(event) {
  event.preventDefault();
  const button = auth$('#activationSubmit');
  const token = auth$('#activationToken').value;
  const password = auth$('#newPermanentPassword').value;
  const confirmation = auth$('#confirmPermanentPassword').value;
  auth$('#authError').textContent = '';
  if (password !== confirmation) {
    auth$('#authError').textContent = 'Пароли не совпадают.';
    return;
  }
  button.disabled = true;
  try {
    const result = await authRequest('/api/auth/activate', { token, password });
    if (result.status !== 200 || result.data?.ok !== true) {
      throw new Error('Сервис активации вернул неподдерживаемый ответ.');
    }
    auth$('#credentialForm').reset();
    showLogin('Пароль установлен', 'Теперь войдите с новым постоянным паролем. Временный пароль больше не действует.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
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
      throw new Error('Сервис авторизации вернул неподдерживаемый этап входа.');
    }
    showAuthenticated(result.data);
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-auth-logout]');
  if (!button) return;
  event.preventDefault();
  logout(button);
});
auth$('#loginForm').addEventListener('submit', submitLogin);
auth$('#credentialForm').addEventListener('submit', submitActivation);
auth$('#showActivation').addEventListener('click', showActivationForm);
auth$('#activationCancel').addEventListener('click', () => { auth$('#credentialForm').reset(); showLogin(); });

fetch('/api/runtime', { cache: 'no-store' })
  .then(response => response.ok ? response.json() : Promise.reject(new Error('runtime_unavailable')))
  .then(async runtime => {
    if (runtime.authProxyEnabled) {
      auth$('#authScreen').hidden = false;
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      if (!await restoreSession()) {
        csrfToken = null;
        showLogin('Вход в систему', 'Войдите под своей учётной записью.');
      }
    } else {
      auth$('#authScreen').hidden = true;
      document.querySelector('.app-shell')?.removeAttribute('hidden');
    }
  })
  .catch(() => {
    auth$('#authScreen').hidden = false;
    showLogin('Авторизация недоступна', 'Не удалось определить режим приложения. Проверьте локальный сервер.');
    auth$('#loginForm').hidden = true;
    auth$('#credentialForm').hidden = true;
    auth$('#showActivation').hidden = true;
  });
