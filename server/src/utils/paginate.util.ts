import { Request } from "express";
import { PaginationProps } from "../types/pagination.types";

const Paginate = <T = unknown>(
    data: T,
    limit: number,
    page: number,
    totalCount: number
) => {
    const totalPages = Math.ceil(totalCount / limit);
    const hasPrevPage = totalPages > 1 && page > 1 ? true : false;
    const hasNextPage = totalPages > 1 && page < totalPages ? true : false;
    return {
        data,
        hasPrevPage,
        hasNextPage,
        prevPage: hasPrevPage ? page - 1 : null,
        nextPage: hasNextPage ? page + 1 : null,
        limit,
        page,
        totalCount,
        totalPages,
    };
};

const preparePaginationProps = (req: Request): PaginationProps => {
    const pageNumber = parseInt(req.query.page as string, 10) || 1;
    const limitNumber = parseInt(req.query.limit as string, 10) || 10;

    let search: string | undefined;
    const searchParam = req.query.search as string | undefined;
    if (searchParam?.trim()) {
        search = searchParam;
    }

    let sortBy = "createdAt";
    let sortOrder: 1 | -1 = 1;

    if (req.query.sort && typeof req.query.sort === "object") {
        const sortObj = req.query.sort as Record<string, any>;
        const sortField = Object.keys(sortObj)[0];
        const sortValue = parseInt(sortObj[sortField], 10);

        if (sortField && (sortValue === 1 || sortValue === -1)) {
            sortBy = sortField;
            sortOrder = sortValue;
        }
    }

    let startDate: Date | undefined;
    let endDate: Date | undefined;

    if (req.query.startDate) {
        const date = new Date(req.query.startDate as string);
        if (!isNaN(date.getTime())) startDate = date;
    }

    if (req.query.endDate) {
        const date = new Date(req.query.endDate as string);
        if (!isNaN(date.getTime())) endDate = date;
    }

    return {
        page: pageNumber,
        limit: limitNumber,
        sortBy,
        sortOrder,
        search,
        startDate,
        endDate,
    };
};

export { Paginate, preparePaginationProps };
