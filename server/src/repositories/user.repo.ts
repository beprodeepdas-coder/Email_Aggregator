import { FilterQuery, Types, UpdateQuery } from "mongoose";
import { UserDto, UserSchemaDto, UpdateUserDto } from "../dtos/user.dto";
import { User } from "../models/user.model";
import { logger } from "../utils/logger.util";
import { randomBytes } from "crypto";

/**
 * CreateOne function creates a new user document and returns it
 *
 * @param {UserDto} createUserDto the user object to be added to the db
 * @returns  {Promise<UserSchemaDto>} the created user document
 */
const createOne = async (createUserDto: UserDto): Promise<UserSchemaDto> => {
    return User.create(createUserDto);
};

/**
 * CreateMany function creates a new user document and returns it
 *
 * @param {UserDto[]} createUserDto the user object array to be added to the db
 * @returns  {Promise<UserSchemaDto>} the created user document
 */
const createMany = async (
    createUserDto: UserDto[]
): Promise<UserSchemaDto[]> => {
    return User.create(createUserDto);
};

/**
 * DeleteOne function deletes a single user from the db by given id and returns the deleted user
 *
 * @param {string} slug slug of the user
 * @returns  {(Promise<UserSchemaDto | null>)} the deleted user document or null for incorrect id
 */
const deleteOne = async (slug: string) => {
    // return User.findOneAndDelete({ slug });
    return User.findOneAndUpdate({ slug }, { 
        isDeleted: true, 
        isBanned: true,
        email: `deleted-user_${randomBytes(12).toString("hex")}`
    })
};

/**
 * find function returns a list of user documents for pagination
 *
 * @returns  {Promise<UserSchemaDto[]>} Array of user documents
 */
const find = async (excludeDeleted: boolean = true) => {
    
    let filter : FilterQuery<UserDto> = {};
    if(excludeDeleted){
        filter = {
            isDeleted: { $not: { $eq: true }}
        };
    }
    return User.find().sort({ createdAt: 1 }).lean();
};

/**
 * findById function returns a single user document by given id
 *
 * @param {Types.ObjectId} id object id of the user
 * @returns  {(Promise<UserSchemaDto | null>)} the user document or null if id not present
 */
const findById = async (id: Types.ObjectId)=> {
    return User.findById(id);
};

/** 
 * findByEmail function returns a single user document by given id
 *
 * @param {string} email email of the user
 * @returns  {(Promise<UserSchemaDto | null>)} the user document or null if id not present
 */
const findByEmail = async (email: string) => {
    return User.findOne({ email });
};

/**
 * findByReferrerCode function returns a single user document by given id
 *
 * @param {string} code referral_code of the user
 * @returns  {(Promise<UserSchemaDto | null>)} the user document or null if id not present
 */
const findByReferrerCode = async (code: string) => {
    return User.findOne({ "referral.code": code });
};

/**
 * findByPhone function returns a single user document by given phone
 *
 * @param {string} phone phone of the user
 * @returns  {(Promise<UserSchemaDto | null>)} the user document or null if phone not present
 */
const findByPhone = async (phone: string) => {
    return User.findOne({ phone });
};

/**
 * findBySlug function returns a single user document by given slug
 *
 * @param {string} slug slug // unique human readable identifier of the user
 * @returns  {(Promise<UserSchemaDto | null>)} the user document or null if slug not present
 */
const findBySlug = async (slug: string) => {
    return User.findOne({ slug }).populate("plan");
};

/**
 * search function searches for users based on the provided query and user ID
 *
 * @param {string} query The search query
 * @returns {Promise<UserSchemaDto[]>} List of user documents matching the search criteria
 */
const search = async (query: string): Promise<UserSchemaDto[]> => {
    const users: UserSchemaDto[] = await User.find(
        { $text: { $search: query } },
        { __v: 0, createdAt: 0, updatedAt: 0 }
    );

    return users;
};

/**
 * updateOne function updates the user document of given id by the fields passed in the dto
 *
 * @param {Types.ObjectId} id object id of the user to be updated
 * @param {UpdateUserDto} dto update dto is an object comprising of fields to be updated
 * @returns  {(Promise<UserSchemaDto | null>)} the updated user document
 */
const updateOne = async (id: Types.ObjectId, dto: UpdateUserDto) => {
    if (dto.password) {
        // Temporarily deleting the password.
        dto.password = "";
        delete dto.password;
    }
    // TO DO Only pass those keys that are changed, other keys are to be removed from DTO.
    logger.info(`[Repository] User Update Request Came ${id} - ${JSON.stringify(dto)}`);
    return User.findOneAndUpdate({ _id: id }, dto, { new: true });
};

/**
 * updateOne function updates the user document of given id by the fields passed in the dto
 *
 * @param {Types.ObjectId} id object id of the user to be updated
 * @param {UpdateUserDto} dto update dto is an object comprising of fields to be updated
 * @returns  {(Promise<UserSchemaDto | null>)} the updated user document
 */
const updateOneFilter = async (filter: FilterQuery<UserDto>, update: UpdateQuery<UserDto>) => {
    return User.findOneAndUpdate(filter,update);
};

const updatePassword = async (_id: Types.ObjectId, password: string) => {
    const user = await User.findOne({_id});
    if(!user) return null;
    user.password = password;

    // eslint-disable-next-line no-console
    console.log("Updated Password: ", password, user.password);
    logger.info(`Updated Password Request Came ${_id} - ${password}`);

    return user.save();
};

const update = async (_id: Types.ObjectId, details: UpdateQuery<UserSchemaDto>) => {
    return User.findOneAndUpdate({ _id }, details, { new: true });
};

const getUserByVerificationToken = async (token: string) => {
    return User.findOne({verification_token: token});
}

export {
    createMany,
    createOne,
    deleteOne,
    find,
    findByEmail,
    findByPhone,
    findByReferrerCode,
    findById,
    findBySlug,
    search,
    updateOne,
    update,
    updatePassword,
    updateOneFilter,
    getUserByVerificationToken
};