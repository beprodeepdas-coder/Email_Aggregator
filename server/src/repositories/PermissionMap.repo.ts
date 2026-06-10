import { FilterQuery, PopulateOptions, UpdateQuery, Types } from "mongoose";
import permissionMap from "../models/permission.map.model";
import {PermissionMapDto, CreatePermissionMapDto} from "../dtos/permission.map.dto"; 


const create = async (details: CreatePermissionMapDto) => {
    return permissionMap.create(details);
};

const findAll = async () => {
    return permissionMap.find();
};

const findOne = async (
    id: Types.ObjectId,
    populate: PopulateOptions[] = [],
    extraFilters: FilterQuery<PermissionMapDto> = {}
) => {
    return permissionMap.findOne({ id, ...extraFilters }).populate(populate);
};


const findProperty = async (
    user: Types.ObjectId,
    property: Types.ObjectId,
) => {
    return permissionMap.findOne({ user, property });
};

const updateOne = async (id: Types.ObjectId, details: UpdateQuery<PermissionMapDto>) => {
    return permissionMap.updateOne({ id }, { $set: details });
};

const deleteOne = async (id: Types.ObjectId) => {
    return permissionMap.deleteOne({ id });
};


export {create, findAll, findOne, updateOne, deleteOne, findProperty };