import type { Session, Workspace } from './domain';
import type { PortalUser } from './auth-types';

/** Creation identity comes from the signed-in user, never from submitted form data. */
export function stampSessionCreators(previous: Workspace | undefined, next: Workspace, user: PortalUser, now: string): void {
  const originals = new Map(previous?.sessions.map(session => [session.id, session]) || []);
  for (const session of next.sessions) {
    const original = originals.get(session.id);
    if (!original) session.createdBy = { userId: user.id, name: user.name, createdAt: now };
    else if (original.createdBy) session.createdBy = { ...original.createdBy };
    else delete session.createdBy;
  }
}

export function canAccessSession(session: Session, workspace: Workspace, athleteId: string): boolean {
  return !!workspace.teams.find(team => team.id === session.team)?.members.includes(athleteId)
    || Object.hasOwn(session.attendance, athleteId);
}

export type SessionComment = {
  id: string;
  sessionId: string;
  athleteId: string;
  userId: string;
  authorName: string;
  authorRole: 'admin' | 'coach' | 'parent' | 'player';
  body: string;
  createdAt: string;
  updatedAt: string;
};
