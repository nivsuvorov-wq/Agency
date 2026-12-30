const auth$ = (selector) => document.querySelector(selector);
let csrfToken = null;
// The first-login challenge exists only in this page's memory. It is never persisted.
let firstLoginChallengeToken = null;
let temporaryPasswordClearTimer = null;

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
      invalid_credentials: 'Логин или временный пароль неверны.',
      invalid_or_expired_challenge: 'Срок первого входа истёк. Введите временный пароль ещё раз.',
      password_policy_rejected: 'Пароль не прошёл проверку. Выберите другой пароль.',
      employee_already_provisioned: 'Учётная запись уже существует. Используйте повторную выдачу временного пароля.',
      too_many_attempts: 'Слишком много попыток. Подождите перед повтором.',
      too_many_requests: 'Слишком много запросов. Подождите перед повтором.',
      authentication_temporarily_unavailable: 'Сервис авторизации временно недоступен.',
      employee_provisioning_unavailable: 'Не удалось создать учётную запись. Проверьте соединение и повторите запрос.',
      temporary_password_reissue_unavailable: 'Не удалось выдать новый временный пароль.',
      request_integrity_rejected: 'Запрос не прошёл проверку безопасности. Обновите страницу и войдите снова.',
      forbidden: 'Операция доступна только администратору.',
      employee_directory_unavailable: 'Не удалось загрузить список сотрудников. Повторите попытку.'
    };
    throw new Error(messages[data.error] || 'Не удалось выполнить запрос. Попробуйте ещё раз.');
  }
  return { status: response.status, data };
}

function hideTemporaryPassword() {
  if (temporaryPasswordClearTimer !== null) {
    clearTimeout(temporaryPasswordClearTimer);
    temporaryPasswordClearTimer = null;
  }
  const result = auth$('#temporaryPasswordResult');
  if (result) result.hidden = true;
  const output = auth$('#temporaryPasswordValue');
  if (output) output.textContent = '';
  const expiry = auth$('#temporaryPasswordExpiry');
  if (expiry) expiry.textContent = '';
}

function displayTemporaryPassword(data) {
  const expiresAt = Date.parse(data?.expiresAt);
  if (typeof data?.temporaryPassword !== 'string' ||
      !Number.isFinite(expiresAt) || expiresAt <= Date.now() ||
      document.visibilityState !== 'visible') {
    hideTemporaryPassword();
    throw new Error('Временный пароль не показан: срок действия истёк или вкладка неактивна.');
  }
  hideTemporaryPassword();
  auth$('#temporaryPasswordValue').textContent = data.temporaryPassword;
  auth$('#temporaryPasswordExpiry').textContent = 'Действует до ' + new Date(expiresAt).toLocaleString();
  auth$('#temporaryPasswordResult').hidden = false;
  temporaryPasswordClearTimer = window.setTimeout(() => {
    hideTemporaryPassword();
    auth$('#authError').textContent = 'Срок временного пароля истёк. Отображение очищено.';
  }, Math.min(expiresAt - Date.now(), 2147483647));
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (auth$('#temporaryPasswordValue')?.textContent) {
    hideTemporaryPassword();
    auth$('#authError').textContent = 'Отображение временного пароля очищено при скрытии вкладки.';
  }
});

function clearEmployeeDirectory() {
  const rows = auth$('#employeeDirectoryRows');
  if (rows) rows.replaceChildren();
  const message = auth$('#employeeDirectoryMessage');
  if (message) message.textContent = 'Список скрыт до следующего входа администратора.';
}

function showLogin(title = 'Вход в систему', description = 'Войдите под своей учётной записью.') {
  firstLoginChallengeToken = null;
  clearEmployeeDirectory();
  auth$('#loginForm').hidden = false;
  auth$('#firstLoginForm').hidden = true;
  auth$('#authenticatedPanel').hidden = true;
  auth$('#authTitle').textContent = title;
  auth$('#authDescription').textContent = description;
  auth$('#authError').textContent = '';
  hideTemporaryPassword();
}

function showFirstLogin(challenge) {
  if (!challenge || typeof challenge.challengeToken !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge.challengeToken) ||
      !Number.isFinite(new Date(challenge.expiresAt).getTime())) {
    throw new Error('Сервис авторизации не выдал корректный одноразовый challenge.');
  }
  firstLoginChallengeToken = challenge.challengeToken;
  auth$('#loginForm').hidden = true;
  auth$('#authenticatedPanel').hidden = true;
  auth$('#firstLoginForm').hidden = false;
  auth$('#authTitle').textContent = 'Первый вход';
  auth$('#authDescription').textContent = 'Временный пароль принят. Создайте постоянный пароль, который знаете только вы.';
  auth$('#firstLoginPassword').value = '';
  auth$('#firstLoginPasswordConfirm').value = '';
  auth$('#authError').textContent = '';
}

async function showAuthenticated(data, user) {
  if (typeof data?.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.csrfToken)) {
    throw new Error('Сервис авторизации не выдал корректный CSRF-токен.');
  }
  if (!user || !['agent', 'manager', 'admin', 'operations'].includes(user.role)) {
    throw new Error('Не удалось определить роль сотрудника.');
  }
  csrfToken = data.csrfToken;
  firstLoginChallengeToken = null;
  auth$('#loginForm').reset();
  auth$('#loginForm').hidden = true;
  auth$('#firstLoginForm').hidden = true;
  const isAdmin = user.role === 'admin';
  auth$('#authenticatedPanel').hidden = !isAdmin;
  auth$('#authScreen').hidden = !isAdmin;
  auth$('#authenticatedUser').textContent = user.displayName || user.username || 'Сотрудник';
  auth$('#employeeProvisionPanel').hidden = !isAdmin;
  document.querySelector('.app-shell')?.removeAttribute('hidden');
  hideTemporaryPassword();
  window.dispatchEvent(new CustomEvent('keyos:authenticated', {
    detail: { userId: user.id, role: user.role }
  }));
  if (user.role === 'admin') void loadEmployeeDirectory();
}

function readCsrfCookie() {
  const prefix = '__Host-key_os_csrf=';
  const value = document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith(prefix))?.slice(prefix.length);
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
}

async function readCurrentUser() {
  const response = await fetch('/api/crm/me', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin'
  });
  if (!response.ok) throw new Error('Не удалось проверить сессию Event Core.');
  const data = await response.json();
  if (!data?.user) throw new Error('Сервис авторизации не вернул пользователя.');
  return data.user;
}

async function restoreSession() {
  const token = readCsrfCookie();
  if (!token) return false;
  try {
    const user = await readCurrentUser();
    await showAuthenticated({ csrfToken: token }, user);
    return true;
  } catch {
    return false;
  }
}

window.KEYOS_AUTH = Object.freeze({
  getCsrfToken: () => csrfToken,
  clear: () => {
    csrfToken = null;
    firstLoginChallengeToken = null;
    document.cookie = '__Host-key_os_csrf=; Path=/; Max-Age=0; Secure; SameSite=Strict';
    auth$('#authScreen').hidden = false;
    document.querySelector('.app-shell')?.setAttribute('hidden', '');
    showLogin('Вход в систему', 'Сессия завершена. Войдите повторно.');
  }
});

async function logout(button) {
  if (button) button.disabled = true;
  try {
    await authRequest('/api/auth/logout', {}, true);
    csrfToken = null;
    firstLoginChallengeToken = null;
    auth$('#authScreen').hidden = false;
    document.querySelector('.app-shell')?.setAttribute('hidden', '');
    showLogin('Вход в систему', 'Вы вышли из KEY OS. Для продолжения войдите снова.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    if (button) button.disabled = false;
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
    if (result.status === 202 && result.data?.firstLoginRequired === true) {
      showFirstLogin({
        challengeToken: result.data.challengeToken,
        expiresAt: result.data.expiresAt
      });
      return;
    }
    if (result.status !== 200) throw new Error('Сервис авторизации вернул неподдерживаемый этап входа.');
    const user = await readCurrentUser();
    await showAuthenticated(result.data, user);
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function submitFirstLoginChange(event) {
  event.preventDefault();
  const button = auth$('#firstLoginSubmit');
  const password = auth$('#firstLoginPassword').value;
  const confirmation = auth$('#firstLoginPasswordConfirm').value;
  if (!firstLoginChallengeToken) {
    showLogin('Вход в систему', 'Временный пароль нужно ввести ещё раз.');
    return;
  }
  if (password !== confirmation) {
    auth$('#authError').textContent = 'Пароли не совпадают.';
    return;
  }
  button.disabled = true;
  auth$('#authError').textContent = '';
  try {
    await authRequest('/api/auth/first-login/change', {
      challengeToken: firstLoginChallengeToken,
      password
    });
    firstLoginChallengeToken = null;
    auth$('#firstLoginForm').reset();
    showLogin('Постоянный пароль сохранён', 'Теперь войдите с логином и новым паролем. Временный пароль больше не действует.');
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
    auth$('#firstLoginPassword').value = '';
    auth$('#firstLoginPasswordConfirm').value = '';
  }
}

function formatEmployeeActivation(value) {
  if (!value) return 'Ещё не активирован';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function renderEmployeeDirectory(employees) {
  const rows = auth$('#employeeDirectoryRows');
  if (!rows) return;
  rows.replaceChildren();
  if (!employees.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'empty-cell';
    cell.textContent = 'Агентские учётные записи не найдены.';
    row.append(cell);
    rows.append(row);
    return;
  }
  for (const employee of employees) {
    const row = document.createElement('tr');
    const name = document.createElement('td');
    name.textContent = employee.displayName;
    const username = document.createElement('td');
    username.textContent = employee.username;
    const status = document.createElement('td');
    const pill = document.createElement('span');
    pill.className = 'employee-directory-status' + (employee.active ? '' : ' inactive');
    pill.textContent = employee.active ? 'Активен' : 'Неактивен';
    status.append(pill);
    const activated = document.createElement('td');
    activated.textContent = formatEmployeeActivation(employee.activatedAt);
    const action = document.createElement('td');
    if (employee.active) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'employee-directory-deactivate';
      button.textContent = 'Деактивировать';
      button.addEventListener('click', async () => {
        if (!window.confirm('Деактивировать учётную запись ' + employee.username + '? Все активные сессии и одноразовые challenge будут отозваны.')) return;
        button.disabled = true;
        const message = auth$('#employeeDirectoryMessage');
        if (message) message.textContent = 'Выполняется деактивация…';
        try {
          const result = await authRequest('/api/auth/employees/' + encodeURIComponent(employee.id) + '/deactivate', {}, true);
          if (result.status !== 200 || result.data?.ok !== true) throw new Error('employee_deactivation_unavailable');
          if (message) message.textContent = 'Сотрудник деактивирован. Сессии и незавершённые challenge отозваны.';
          await loadEmployeeDirectory();
        } catch (error) {
          if (message) message.textContent = error.message || 'Не удалось деактивировать сотрудника.';
          button.disabled = false;
        }
      });
      action.append(button);
    } else {
      action.textContent = '—';
    }
    row.append(name, username, status, activated, action);
    rows.append(row);
  }
}

async function loadEmployeeDirectory() {
  const rows = auth$('#employeeDirectoryRows');
  const message = auth$('#employeeDirectoryMessage');
  const refresh = auth$('#refreshEmployeeDirectory');
  if (!rows || !message) return;
  if (refresh) refresh.disabled = true;
  message.textContent = 'Загружаем список сотрудников…';
  try {
    const response = await fetch('/api/auth/employees', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin'
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok || !Array.isArray(data.employees)) {
      const errors = {
        unauthorized: 'Сессия завершена. Войдите повторно.',
        forbidden: 'Список доступен только администратору.',
        employee_directory_unavailable: 'Сервис списка сотрудников временно недоступен.'
      };
      throw new Error(errors[data.error] || 'Не удалось загрузить список сотрудников.');
    }
    renderEmployeeDirectory(data.employees);
    message.textContent = 'Сотрудников: ' + data.employees.length + '. Отображаются только учётные записи агентов.';
  } catch (error) {
    rows.replaceChildren();
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'empty-cell';
    cell.textContent = error.message || 'Не удалось загрузить список сотрудников.';
    row.append(cell);
    rows.append(row);
    message.textContent = error.message || 'Не удалось загрузить список сотрудников.';
  } finally {
    if (refresh) refresh.disabled = false;
  }
}

auth$('#refreshEmployeeDirectory')?.addEventListener('click', loadEmployeeDirectory);

async function submitEmployeeProvision(event) {
  event.preventDefault();
  const button = auth$('#employeeProvisionSubmit');
  button.disabled = true;
  auth$('#authError').textContent = '';
  hideTemporaryPassword();
  try {
    const result = await authRequest('/api/auth/employees', {
      username: auth$('#newEmployeeUsername').value.trim(),
      displayName: auth$('#newEmployeeDisplayName').value.trim(),
      email: auth$('#newEmployeeEmail').value.trim() || null,
      role: 'agent',
      idempotencyKey: crypto.randomUUID()
    }, true);
    if (result.status !== 201) {
      throw new Error('Сервис не подтвердил выдачу временного пароля.');
    }
    displayTemporaryPassword(result.data);
    auth$('#employeeProvisionForm').reset();
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function submitTemporaryPasswordReissue(event) {
  event.preventDefault();
  const button = auth$('#temporaryPasswordReissueSubmit');
  const username = auth$('#reissueEmployeeUsername').value.trim();
  button.disabled = true;
  auth$('#authError').textContent = '';
  hideTemporaryPassword();
  try {
    const result = await authRequest('/api/auth/employees/' + encodeURIComponent(username) + '/temporary-password', {}, true);
    if (result.status !== 200) {
      throw new Error('Сервис не подтвердил повторную выдачу временного пароля.');
    }
    displayTemporaryPassword(result.data);
  } catch (error) {
    auth$('#authError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function copyTemporaryPassword() {
  const value = auth$('#temporaryPasswordValue').textContent;
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    auth$('#authError').textContent = 'Временный пароль скопирован. Передайте его сотруднику безопасным способом.';
  } catch {
    auth$('#authError').textContent = 'Не удалось скопировать пароль. Выделите его вручную.';
  }
}

document.addEventListener('click', event => {
  const logoutButton = event.target.closest('[data-auth-logout]');
  if (logoutButton) {
    event.preventDefault();
    logout(logoutButton);
    return;
  }
  if (event.target.closest('#cancelFirstLogin')) {
    event.preventDefault();
    firstLoginChallengeToken = null;
    showLogin('Вход в систему', 'Введите временный пароль, чтобы продолжить первый вход.');
    return;
  }
  if (event.target.closest('#copyTemporaryPassword')) {
    event.preventDefault();
    copyTemporaryPassword();
    return;
  }
  if (event.target.closest('#clearTemporaryPassword')) {
    event.preventDefault();
    hideTemporaryPassword();
    auth$('#authError').textContent = 'Одноразовый показ очищен. Для повторной выдачи используйте форму ниже.';
  }
});

auth$('#loginForm').addEventListener('submit', submitLogin);
auth$('#firstLoginForm').addEventListener('submit', submitFirstLoginChange);
auth$('#employeeProvisionForm').addEventListener('submit', submitEmployeeProvision);
auth$('#temporaryPasswordReissueForm').addEventListener('submit', submitTemporaryPasswordReissue);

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
  });
