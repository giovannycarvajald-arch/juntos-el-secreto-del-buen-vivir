export type FamilyRole='parent'|'child';
export type MemberAccessMode='managed'|'pin';
export interface FamilyMember { id:string; family_id:string; auth_user_id:string|null; display_name:string; role:FamilyRole; access_mode:MemberAccessMode; avatar_emoji:string; created_at:string; }
