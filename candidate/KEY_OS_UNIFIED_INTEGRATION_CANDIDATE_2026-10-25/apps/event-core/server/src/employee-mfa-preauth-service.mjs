const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function createEmployeeMfaPreauthService({
  challengeRepository,
  enrollmentService
} = {}) {
  if (!challengeRepository ||
      typeof challengeRepository.inspect !== 'function' ||
      typeof challengeRepository.completeEnrollment !== 'function') {
    throw new TypeError('employee_auth_challenge_repository_required');
  }
  if (!enrollmentService ||
      typeof enrollmentService.startEnrollment !== 'function' ||
      typeof enrollmentService.confirmEnrollment !== 'function') {
    throw new TypeError('employee_mfa_enrollment_service_required');
  }

  async function inspectEnrollmentToken(token) {
    if (typeof token !== 'string' || !TOKEN.test(token)) return null;
    const challenge = await challengeRepository.inspect(token);
    if (!challenge || challenge.purpose !== 'mfa_enrollment' ||
        typeof challenge.userId !== 'string' ||
        typeof challenge.username !== 'string') return null;
    return challenge;
  }

  return Object.freeze({
    async startEnrollment(command = {}) {
      const challenge = await inspectEnrollmentToken(command.challengeToken);
      if (!challenge) return Object.freeze({ started: false });
      const result = await enrollmentService.startEnrollment({
        userId: challenge.userId,
        actorId: challenge.userId,
        username: challenge.username,
        requestId: command.requestId
      });
      return Object.freeze({
        started: true,
        expiresAt: result.expiresAt,
        otpauthUri: result.otpauthUri
      });
    },

    async confirmEnrollment(command = {}) {
      const challenge = await inspectEnrollmentToken(command.challengeToken);
      if (!challenge) return Object.freeze({ enabled: false });
      const result = await enrollmentService.confirmEnrollment({
        userId: challenge.userId,
        actorId: challenge.userId,
        code: command.code,
        requestId: command.requestId
      });
      if (!result.enabled) return Object.freeze({ enabled: false });
      const consumed = await challengeRepository.completeEnrollment({
        token: command.challengeToken,
        requestId: command.requestId
      });
      if (consumed !== true) return Object.freeze({ enabled: false });
      return Object.freeze({ enabled: true, enabledAt: result.enabledAt });
    }
  });
}
