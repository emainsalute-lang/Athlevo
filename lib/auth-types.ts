export type PortalRole = 'admin' | 'coach' | 'viewer' | 'parent' | 'player';
export type PortalUser = {
    id: string;
    name: string;
    email: string;
    role: PortalRole;
};
export type AuthState = {
    user: PortalUser | null;
    mode: 'local' | 'hosted';
    setupRequired: boolean;
    denied?: boolean;
    recoveryEmailAvailable?: boolean;
};
