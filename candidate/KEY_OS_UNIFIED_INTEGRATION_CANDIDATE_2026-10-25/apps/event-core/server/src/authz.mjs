/**
 * Fail-closed authentication/authorization primitives for KEY OS.
 *
 * This module deliberately does not parse browser identity headers or cookies itself.
 * The host application injects the trusted server-side session resolver and
 * authoritative user lookup. The first-slice runtime factory composes these primitives,
 * but the active server entrypoint intentionally does not mount employee-auth or CRM
 * handlers pending the documented security and release acceptance gates. Route-level
 * action checks remain separate from repository-enforced record/field scope.
 */

const KNOWN_ROLES = new Set(['agent', 'manager', 'admin', 'operations']);

const denied = (code = 'unauthorized') => {
  const error = new Error(code);
  error.code = code;
  error.status = code === 'forbidden' ? 403 : 401;
  return error;
};

const unavailable = () => {
  const error = new Error('authentication_service_unavailable');
  error.code = 'authentication_service_unavailable';
  error.status = 503;
  return error;
};

function validUserId(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

/**
 * Resolves a trusted server session to an active KEY OS user.
 * resolveSession must validate the session cryptographically/server-side and return
 * { userId, sessionIdHash }; invalid credentials may be signaled with status 401.
 * loadUser must query the authoritative user store. Dependency failures return 503,
 * not 401, so an outage is not misreported as a bad credential.
 * Raw cookies, tokens and session IDs are never copied into the principal.
 */
export function createPrincipalResolver({ resolveSession, loadUser }) {
  if (typeof resolveSession !== 'function' || typeof loadUser !== 'function') {
    throw new TypeError('trusted_session_resolver_and_user_lookup_required');
  }

  return async function resolvePrincipal(request) {
    let session;
    try {
      session = await resolveSession(request);
    } catch (error) {
      if (error?.status === 401) throw denied();
      throw unavailable();
    }

    if (!session || !validUserId(session.userId) ||
        typeof session.sessionIdHash !== 'string' ||
        !/^[a-f0-9]{32,128}$/i.test(session.sessionIdHash)) {
      throw denied();
    }

    let user;
    try {
      user = await loadUser(session.userId);
    } catch {
      throw unavailable();
    }

    if (!user || user.id !== session.userId || user.active !== true ||
        !KNOWN_ROLES.has(user.role)) {
      throw denied();
    }

    return Object.freeze({
      userId: user.id,
      role: user.role,
      active: true,
      authMethod: 'server-session',
      sessionIdHash: session.sessionIdHash.toLowerCase()
    });
  };
}

/** Permission policy is injected by the application owner; absent policy denies all. */
export function hasPermission(principal, permission, permissionPolicy = Object.freeze({})) {
  if (!principal || principal.active !== true || !KNOWN_ROLES.has(principal.role) ||
      typeof permission !== 'string' || !permission.trim()) return false;
  const allowedRoles = permissionPolicy?.[permission];
  return Array.isArray(allowedRoles) && allowedRoles.includes(principal.role);
}

export function requirePermission(principal, permission, permissionPolicy = Object.freeze({})) {
  if (!hasPermission(principal, permission, permissionPolicy)) throw denied('forbidden');
  return principal;
}

export function getTrustedActorId(principal) {
  if (!principal || principal.active !== true || !validUserId(principal.userId) ||
      !KNOWN_ROLES.has(principal.role)) throw denied();
  return principal.userId;
}

export const KEY_OS_ROLES = Object.freeze([...KNOWN_ROLES]);

/**
 * Enforces object-level authorization through an application-owned access checker.
 * The checker must evaluate the requested resource in the database (not trust client
 * supplied owner/team fields). Missing, malformed, or failing checkers deny access.
 */
export async function requireResourceAccess(principal, { resourceType, resourceId, action }, accessChecker) {
  if (!principal || principal.active !== true || !validUserId(principal.userId) ||
      !KNOWN_ROLES.has(principal.role)) throw denied();
  if (typeof resourceType !== 'string' || !resourceType.trim() ||
      typeof resourceId !== 'string' || !resourceId.trim() ||
      typeof action !== 'string' || !action.trim() || typeof accessChecker !== 'function') {
    throw denied('forbidden');
  }
  let allowed = false;
  try {
    allowed = await accessChecker(Object.freeze({
      actorId: principal.userId,
      role: principal.role,
      resourceType: resourceType.trim(),
      resourceId: resourceId.trim(),
      action: action.trim()
    }));
  } catch {
    throw unavailable();
  }
  if (allowed !== true) throw denied('forbidden');
  return principal;
}


/**
 * Owner-approved first-slice named action policy (2026-11-01).
 * Resource scope and transactional invariants remain enforced independently by repositories.
 * This map is an explicit role-capability layer, not a substitute for record/field scope.
 */
export const KEY_OS_FIRST_SLICE_ACTION_POLICY = Object.freeze({
  'lead.read.assigned': Object.freeze(['agent']),
  'lead.read.agency': Object.freeze(['manager']),
  'contact.read.via_assigned_lead': Object.freeze(['agent']),
  'task.read.visible': Object.freeze(['agent']),
  'lead.create': Object.freeze(['manager']),
  'lead.create_from_existing_contact': Object.freeze(['manager']),
  'lead.update.details': Object.freeze(['manager']),
  'lead.assign': Object.freeze(['manager']),
  'lead.reassign': Object.freeze(['manager']),
  'interaction.record_and_followup': Object.freeze(['agent']),
  'calendar.event.create': Object.freeze(['agent', 'manager']),
  'calendar.event.update': Object.freeze(['agent', 'manager']),
  'calendar.event.complete': Object.freeze(['agent', 'manager']),
  'calendar.event.cancel': Object.freeze(['agent', 'manager']),
  'calendar.event.assign': Object.freeze(['manager']),
  'calendar.event.attendance.record': Object.freeze(['agent', 'manager']),
  'calendar.event.attendance.correct': Object.freeze(['manager']),
  'calendar.event.respond': Object.freeze(['agent', 'manager']),
  'calendar.event.recontact_task.create': Object.freeze(['agent']),
  'task.status.complete': Object.freeze(['agent']),
  'task.status.cancel': Object.freeze(['agent']),
  'deal.contract.confirm_signed': Object.freeze(['manager']),
  'deal.document_item.read': Object.freeze(['agent', 'manager']),
  'deal.document_item.create': Object.freeze(['agent', 'manager']),
  'deal.document_item.transition': Object.freeze(['agent', 'manager']),
  'deal.document_item.attachment.link': Object.freeze(['agent', 'manager']),
  'finance.read': Object.freeze(['manager']),
  'finance.commission_basis.record': Object.freeze(['manager']),
  'finance.commission_basis.evidence.revoke': Object.freeze(['manager']),
  'finance.commission_basis.evidence.add': Object.freeze(['manager']),
  'finance.agent_compensation.configure': Object.freeze(['manager']),
  'finance.agent_compensation.pay': Object.freeze(['manager']),
  'finance.agent_compensation.refund': Object.freeze(['manager']),
  'finance.expense.record': Object.freeze(['manager']),
  'finance.movement.record': Object.freeze(['manager']),
  'finance.movement.reconcile': Object.freeze(['manager']),
  'auth.employee.provision': Object.freeze(['manager', 'admin']),
  'auth.employee.deactivate': Object.freeze(['admin']),
  'auth.employee.activation.issue': Object.freeze(['manager', 'admin']),
  'auth.employee.password_reset.issue': Object.freeze(['manager', 'admin'])
});


/**
 * Creates the immutable first-slice named-action capability check.
 * This answers only "may this role attempt this named action?".
 * Resource ownership/assignment and field/transition scope remain enforced by
 * the SQL repositories and their transaction-level invariants.
 */
export function createFirstSliceActionAuthorizer(policy = KEY_OS_FIRST_SLICE_ACTION_POLICY) {
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    throw new TypeError('valid_action_permission_policy_required');
  }
  const snapshot = Object.freeze(Object.fromEntries(
    Object.entries(policy).map(([key, roles]) => {
      if (!key.trim() || !Array.isArray(roles) ||
          roles.some(role => !KNOWN_ROLES.has(role)) ||
          new Set(roles).size !== roles.length) {
        throw new TypeError('invalid_action_permission_policy');
      }
      return [key, Object.freeze([...roles])];
    })
  ));
  return async function authorizeFirstSliceAction(principal, action) {
    return hasPermission(principal, action, snapshot);
  };
}
