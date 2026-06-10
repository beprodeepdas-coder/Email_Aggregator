import { query } from "express-validator";

export const paginationValidators = [
    query("page")
        .optional()
        .isInt({ min: 1 })
        .withMessage("Page must be a positive integer greater than 1."),

    query("limit")
        .optional()
        .isInt({ min: 1 })
        .withMessage("Limit must be a positive integer greater than 1."),

    query("search").optional().isString().trim().withMessage("Provide the search string."),

    query("sort")
        .optional()
        .custom((value) => {
            if (typeof value !== "object" || Array.isArray(value)) {
                throw new Error("Sort must be an object with valid keys.");
            }

            for (const field in value) {
                const direction = value[field];
                if (!["1", "-1", 1, -1].includes(direction)) {
                    throw new Error(
                        `Sort order for '${field}' must be 1 (asc) or -1 (desc).`
                    );
                }
            }

            return true;
        }),

    query("startDate")
        .optional()
        .isISO8601()
        .toDate()
        .withMessage("startDate must be a valid date type."),

    query("endDate")
        .optional()
        .isISO8601()
        .toDate()
        .withMessage("endDate must be a valid date type."),
];
