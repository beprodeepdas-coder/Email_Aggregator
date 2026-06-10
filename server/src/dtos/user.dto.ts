import { Document, Types } from "mongoose";

type UserDto = {
    name: string;
    email: string;
    role: RoleTypes;
    password: string;
    last_login: Date;
    is_verified: boolean;
    profile_image?: string;
    slug: string; // profile username // url
    is_banned: boolean;
    verification_token?: string;
    last_used_property?: Types.ObjectId;
};

enum RoleTypes {
    ADMIN = "Admin",
    USER = "User",
    SUPERADMIN = "Super Admin",
    EDITOR = "Content Editor",
    ANALYST = "Analyst",
}

type Prettier<T> = {
    [P in keyof T] : T[P];
// eslint-disable-next-line @typescript-eslint/ban-types
} & {};

type UserSchemaDto = UserDto & Document;

type CreateUserDto = UserDto;
type UpdateUserDto = Partial<UserDto>;

export {
    UserDto,
    RoleTypes,
    UserSchemaDto,
    CreateUserDto,
    UpdateUserDto,
    Prettier,
};
