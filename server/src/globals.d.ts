import { Types } from "mongoose";
import { RoleTypes } from "./dtos/user.dto";

declare global {
    namespace Express {
        interface Locals {
            user?: {
                _id: Types.ObjectId,
                email: string,
                slug: string,
                role: RoleTypes
            }
        }
    }
}