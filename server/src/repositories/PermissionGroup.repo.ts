import { FilterQuery, PopulateOptions, UpdateQuery } from "mongoose";
import PermissionGroup from "../models/permission.group.model";
import {PermissionGroupDto, UpdatePermissionGroupDto} from "../dtos/permission.group.dto"; 

const findAll = async () => {
    return PermissionGroup.find();
};


const findOne = async (
    slug: string,
    populate: PopulateOptions[] = [],
    extraFilters: FilterQuery<PermissionGroupDto> = {}
) => {
    return PermissionGroup.findOne({ slug, ...extraFilters }).populate(populate);
};

const findMatched = async (filter: FilterQuery<PermissionGroupDto> = {}) => {
    return PermissionGroup.findOne(filter);
};

const updateOne = async (slug: string, details: UpdateQuery<PermissionGroupDto>) => {
    return PermissionGroup.updateOne({ slug }, { $set: details });
};

const deleteOne = async (slug: string) => {
    return PermissionGroup.deleteOne({ slug });
};


export {findAll, findOne, updateOne, deleteOne, findMatched };