import { T_Api_Error_Res } from "api/api.types";
import { AxiosError } from "axios";
import dayjs, { Dayjs } from "dayjs";

export function toTitleCase(strs: string | undefined) {
  if (!strs) return;
  return strs
    .split(" ")
    .map((el) => el[0].toUpperCase() + el.substring(1))
    .join(" ");
}

export const formatMoney = (price: number) => {
  const formattedAmount = price.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return formattedAmount;
};

export function formatDate(date: Date | string) {
  return dayjs(date).format(`DD MMM YYYY`);
}

export function formatDateTime(date: Date | string) {
  return dayjs(date).format(`hh:mma • DD MMM YYYY`);
}
export function formatTime(date: Date | string) {
  return dayjs(date).format(`hh:mma`);
}

export function slugify(str: string) {
  str = str.replace(/^\s+|\s+$/g, ""); // trim leading/trailing white space
  str = str.toLowerCase(); // convert string to lowercase
  str = str
    .replace(/[^a-z0-9 -]/g, "") // remove any non-alphanumeric characters
    .replace(/\s+/g, "-") // replace spaces with hyphens
    .replace(/-+/g, "-"); // remove consecutive hyphens
  return str;
}

export function getErrorMessage<T extends AxiosError<T_Api_Error_Res>>(error: T | unknown) {
  if (error instanceof AxiosError) {
    const err = error as T;
    return (
      err?.response?.data?.result?.message ??
      (typeof err?.response?.data?.result?.error === "string" ? err?.response?.data?.result?.error : undefined) ??
      err?.response?.data?.message ??
      err?.message
    );
  } else if (error instanceof Error) {
    return error?.message;
  } else return String(error);
}

export function formatCurrYear(date: Dayjs) {
  const isCurrYear = date.isSame(dayjs(), "year");
  return date.format(`DD MMM${isCurrYear ? "" : " YYYY"}`);
}
/**
 * **CAUTION**: It is expected both the date are ISO Date strings
 * @param startDate string
 * @param endDate string
 */
export function collapsedDateRangeText(start: string | undefined, end: string | undefined) {
  const startDate = dayjs(start);
  const endDate = dayjs(end);
  if (!start) {
    return `Till ${formatCurrYear(endDate)}`;
  }
  if (!end) {
    return `${formatCurrYear(startDate)} - Today`;
  }
  const isSameDate = startDate.isSame(endDate, "date");
  const isSameMonth = startDate.isSame(endDate, "month");
  const isSameYear = startDate.isSame(endDate, "year");

  if (isSameDate) {
    return formatCurrYear(endDate);
  } else if (isSameMonth) {
    return `${startDate.format("DD")} - ${formatCurrYear(endDate)}`;
  } else if (isSameYear) {
    return `${startDate.format("DD MMM")} - ${formatCurrYear(endDate)}`;
  } else {
    return `${formatDate(start)} - ${formatDate(end)}`;
  }
}

export function formatDuration(minutes: number) {
  if (minutes > 60) {
    const hour = minutes / 60;
    const restMinutes = minutes % 60;
    return `${hour.toFixed(0)}h ${Math.floor(restMinutes)}m`;
  } else if (minutes === 0) {
    return "Not recorded yet";
  }
  return `${Math.floor(minutes)}m ${Math.round((minutes - Math.floor(minutes)) * 60)}s`;
}

export function delay(milliseconds: number, cb?: () => void): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => {
      cb?.();
      resolve();
    }, milliseconds);
  });
}
