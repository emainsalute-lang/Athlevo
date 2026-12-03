export type PortalRole = 'admin' | 'coach' | 'viewer' | 'parent' | 'player';
export type PortalUser = {
    id: string;
    name: string;
    email: string;
    role: PortalRole;
    workspaceMode?:'shared';
    requestedTeam?:string;
    requestedRole?:'coach'|'parent'|'player';
};
export type AuthState = {
    user: PortalUser | null;
    mode: 'local' | 'hosted';
    provider?:'firebase';
    setupRequired: boolean;
    denied?: boolean;
    recoveryEmailAvailable?: boolean;
};
