import { Request, RequestHandler } from "express";

export interface TypedRequestBody<T> extends Request {
    body: T;
}

export type RequestHandlerWithTypedBody<T> = RequestHandler<any, any, T>;

export type ServiceResponse<TData = any, TErr = any> = {
    code: "success" | "failure";
    message: string;
    data?: TData;
    error?: TErr;
    statusCode?: number;
};

export type ServiceHandler<
    TArgs extends Record<string, any> = object,
    TData = any,
    TErr = any
> = (args: TArgs) => Promise<ServiceResponse<TData, TErr>>;