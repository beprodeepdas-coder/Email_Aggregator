import { FilterQuery, PopulateOptions, UpdateQuery } from "mongoose";
import { PropertyDto, CreatePropertyDto } from "../dtos/property.dto";
import Property from "../models/property.model";

const create = async (details: CreatePropertyDto) => {
    return Property.create(details);
};

const findOne = async (
    slug: string,
    populate: PopulateOptions[] = [],
    extraFilters: FilterQuery<PropertyDto> = {}
) => {
    return Property.findOne({ slug, ...extraFilters }).populate(populate);
};

const findAll = async () => {
    return Property.find();
};

const find = async (
    filter: FilterQuery<PropertyDto> = {},
    page: number,
    limit: number,
    sort: { [key in keyof Partial<PropertyDto>]: 1 | -1 } | { _id: 1 | -1 } = {
        _id: -1,
    },
    populate: PopulateOptions[] = []
) => {
    return Property.find(filter)
        .sort(sort)
        .skip(limit * (page - 1))
        .limit(limit)
        .populate(populate);
};

const count = async (filter: FilterQuery<PropertyDto> = {}) => {
    return Property.countDocuments(filter);
};

const updateOne = async (slug: string, details: UpdateQuery<PropertyDto>) => {
    return Property.updateOne({ slug }, { $set: details });
};

const deleteOne = async (slug: string) => {
    return Property.deleteOne({ slug });
};

export { create, find, findOne, findAll, count, updateOne, deleteOne };
