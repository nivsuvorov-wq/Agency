const auth$ = (selector) => document.querySelector(selector);
let csrfToken = null;
let credentialToken = null;
let credentialPurpose = null;

async function authRequest(path, body, { csrf = false } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (csrf) {
    const token = csrfToken || readCsrfCookie();
    if (!token) throw new Error('Сессия не подтверждена. Обновите страницу.');
    headers['x-csrf-token'] = token;
  }
  const response = await fetch(path, {
    method: 'POST', cache: 'no-store', credentials: 'same-origin',
    headers, body: JSON.stringify(body)
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) {
    const messages = {
      invalid_credentials: 'Логин или пароль неверны.',
      too_many_attempts: 'Слишком много попыток. Подождите перед повторным входом.',
      password_policy_rejected: 'Пароль должен содержать не менее 12 символов и не входить в список распространённых или скомпрометированных паролей.',
      invalid_or_expired_link: 'Ссылка недействительна или срок её действия истёк. Запросите новую ссылку у менеджера.',
      credential_delivery_unavailable: 'Не удалось отправить ссылку. Попробуйте позже.',
      too_many_requests: 'Слишком много запросов. Подождите и повторите попытку.',
      authentication_temporarily_unavailable: 'Сервис авторизации временно недоступен.'
    };
    throw new Error(messages[data.error] || 'Не удалось выполнить запрос. Попробуйте ещё раз.');
  }
  return { status: response.status, data };
}

function showAuthStep(step, title, description) {
  auth$('#loginForm').hidden = step !== 'login';
  auth$('#credentialForm').hidden = step !== 'credential';
  auth$('#authenticatedPanel').hidden = step !== 'authenticated';
  auth$('#restartLogin').hidden = step !== 'credential';
  auth$('#authTitle').textContent = title;
  auth$('#authDescription').textContent = description;
  auth$('#authError').textContent = '';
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

function clearCredentialContext() {
  credentialToken = null;
  credentialPurpose = null;
  auth$('#credentialForm').reset();
}

function readCredentialContext() {
  const purpose = location.pathname === '/activate'
    ? 'activation'
    : (location.pathname === '/password-reset' ? 'password_reset' : null);
  if (!purpose) return null;
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get('token');
  history.replaceState(null, '', location.pathname + location.search);
  if (Array.from(params.keys()).length !== 1 || typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return { purpose, token: null };
  }
  return { purpose, token };
}

function showAuthenticated(data) {
  if (typeof data?.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.csrfToken)) {
    throw new Error('Сервис авторизации не выдал корректный CSRF-токен.');
  }
  csrfToken = data.csrfToken;
  writeCsrfCookie(csrfToken);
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
    if (result.status !== 200) throw new Error('Сервис вернул неподдерживаемый этап авторизации.');
    showAuthenticated(result.data);
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function submitCredential(event) {
  event.preventDefault();
  const button = auth$('#credentialSubmit');
  const password = auth$('#credentialPassword').value;
  const confirmation = auth$('#credentialPasswordConfirm').value;
  if (Array.from(password).length < 12) {
    auth$('#authError').textContent = 'Минимальная длина пароля — 12 символов.';
    return;
  }
  if (password !== confirmation) {
    auth$('#authError').textContent = 'Пароли не совпадают.';
    return;
  }
  if (!credentialToken || !credentialPurpose) {
    auth$('#authError').textContent = 'Ссылка недействительна. Запросите новую у менеджера.';
    return;
  }
  button.disabled = true;
  auth$('#authError').textContent = '';
  const path = credentialPurpose === 'activation' ? '/api/auth/activate' : '/api/auth/password-reset';
  try {
    await authRequest(path, { token: credentialToken, password });
    clearCredentialContext();
    history.replaceState(null, '', '/');
    showAuthStep('login', 'Пароль сохранён', 'Теперь войдите в KEY OS под своим логином и новым паролем.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function restartLogin() {
  clearCredentialContext();
  showAuthStep('login', 'Вход в систему', 'Войдите под своей учётной записью.');
}

auth$('#loginForm').addEventListener('submit', submitLogin);
auth$('#credentialForm').addEventListener('submit', submitCredential);
auth$('#restartLogin').addEventListener('click', restartLogin);

async function logout() {
  const button = auth$('#logoutBtn');
  const status = auth$('#logoutStatus');
  button.disabled = true;
  status.textContent = '';
  try {
    await authRequest('/api/auth/logout', {}, { csrf: true });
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

const credentialContext = readCredentialContext();
if (credentialContext) {
  auth$('#authScreen').hidden = false;
  document.querySelector('.app-shell')?.setAttribute('hidden', '');
  credentialPurpose = credentialContext.purpose;
  credentialToken = credentialContext.token;
  if (!credentialToken) {
    showAuthStep('credential', 'Ссылка недействительна', 'Откройте полную ссылку из письма или запросите новую у менеджера.');
    auth$('#credentialForm').hidden = true;
    auth$('#authError').textContent = 'В ссылке отсутствует действительный одноразовый токен.';
  } else {
    showAuthStep(
      'credential',
      credentialPurpose === 'activation' ? 'Активируйте учётную запись' : 'Сброс пароля',
      'Придумайте пароль длиной не менее 12 символов. KEY OS проверит его надёжность перед сохранением.'
    );
  }
} else {
  fetch('/api/runtime', { cache: 'no-store' })
    .then(response => response.ok ? response.json() : Promise.reject(new Error('runtime_unavailable')))
    .then(runtime => {
      auth$('#logoutBtn').hidden = true;
      if (runtime.authProxyEnabled) {
        auth$('#authScreen').hidden = false;
        document.querySelector('.app-shell')?.setAttribute('hidden', '');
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
          showAuthStep('login', 'Вход в систему', 'Войдите под своей учётной записью.');
          clearCsrfCookie();
        }
      } else {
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
}
