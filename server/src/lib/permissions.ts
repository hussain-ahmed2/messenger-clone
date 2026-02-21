import { createAccessControl } from "better-auth/plugins";
import { defaultStatements, adminAc } from "better-auth/plugins/admin/access";

export const statement = {
	message: ["create", "read", "share", "update", "delete"],
	...defaultStatements,
} as const;

export const ac = createAccessControl(statement);

const user = ac.newRole({
	message: ["create", "read", "share", "update", "delete"],
});

const admin = ac.newRole({ ...adminAc.statements });

export const roles = { user, admin };

export type Roles = keyof typeof roles;
export const ROLES = { user: "user", admin: "admin" } as const;
