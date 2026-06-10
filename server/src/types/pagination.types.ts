export type PaginationProps = {
    page: number;
    limit: number;
    sortBy: string;
    sortOrder: 1 | -1;
    search?: string;
    startDate?: Date;
    endDate?: Date;
};  