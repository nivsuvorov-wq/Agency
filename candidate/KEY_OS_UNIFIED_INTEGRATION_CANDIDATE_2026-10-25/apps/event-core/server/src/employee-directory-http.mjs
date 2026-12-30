const response = (status, body) => Object.freeze({
  status,
  body: Object.freeze(body),
  headers: Object.freeze({
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff'
  })
});

export function createEmployeeDirectoryHttpHandler({
  employeeDirectoryRepository, resolvePrincipal, authorizeAction
} = {}) {
  if (!employeeDirectoryRepository ||
      typeof employeeDirectoryRepository.listAdminEmployeeDirectory !== 'function') {
    throw new TypeError('employee_directory_repository_required');
  }
  for (const [name, fn] of Object.entries({ resolvePrincipal, authorizeAction })) {
    if (typeof fn !== 'function') throw new TypeError('employee_directory_dependency_required:' + name);
  }

  return async function handleEmployeeDirectory(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return response(400, { error: 'invalid_request' }); }
    if (url.pathname !== '/api/auth/employees') return response(404, { error: 'not_found' });
    if (String(request.method || '').toUpperCase() !== 'GET') {
      return response(405, { error: 'method_not_allowed' });
    }
    const keys = [...url.searchParams.keys()];
    if (keys.some(key => key !== 'limit') || new Set(keys).size !== keys.length) {
      return response(400, { error: 'invalid_query' });
    }
    const rawLimit = url.searchParams.get('limit');
    const limit = rawLimit === null ? 100 : (/^(?:[1-9][0-9]{0,2})$/.test(rawLimit) ? Number(rawLimit) : NaN);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return response(400, { error: 'invalid_query' });
    }

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      return response(error?.status === 503 ? 503 : 401, {
        error: error?.status === 503 ? 'authentication_temporarily_unavailable' : 'unauthorized'
      });
    }
    if (!principal || principal.active !== true || principal.role !== 'admin') {
      return response(403, { error: 'forbidden' });
    }
    try {
      if (await authorizeAction(principal, 'auth.employee.directory.read') !== true) {
        return response(403, { error: 'forbidden' });
      }
    } catch {
      return response(503, { error: 'authentication_temporarily_unavailable' });
    }
    try {
      const employees = await employeeDirectoryRepository.listAdminEmployeeDirectory(principal, { limit });
      if (!Array.isArray(employees) || employees.length > limit || employees.some(employee =>
        !employee || typeof employee.id !== 'string' || typeof employee.username !== 'string' ||
        typeof employee.displayName !== 'string' || typeof employee.active !== 'boolean' ||
        !(employee.activatedAt === null || employee.activatedAt instanceof Date ||
          typeof employee.activatedAt === 'string')
      )) throw new Error('employee_directory_result_invalid');
      return response(200, {
        employees: employees.map(employee => ({
          id: employee.id,
          username: employee.username,
          displayName: employee.displayName,
          active: employee.active,
          activatedAt: employee.activatedAt instanceof Date
            ? employee.activatedAt.toISOString()
            : employee.activatedAt
        }))
      });
    } catch {
      return response(503, { error: 'employee_directory_unavailable' });
    }
  };
}
