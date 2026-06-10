import * as dotenv from "dotenv";
import {Types} from "mongoose"

export function randomStringSequence(length: number, chars: string) {
    var mask = "";
    if (chars.indexOf("a") > -1) mask += "abcdefghijklmnopqrstuvwxyz";
    if (chars.indexOf("A") > -1) mask += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (chars.indexOf("#") > -1) mask += "0123456789";
    if (chars.indexOf("!") > -1) mask += "~`!@#$%^&*()_+-={}[]:\";'<>?,./|\\";
    var result = "";
    for (var i = length; i > 0; --i)
        result += mask[Math.floor(Math.random() * mask.length)];
    return result;
}

if (!process.env.NODE_ENV) {
    dotenv.config({ path: `.env.production` });
} else {
    dotenv.config({ path: `.env.${process.env.NODE_ENV}` });
}
export function getFileBaseUrl() {
    if (process.env.BASE_URL?.includes("zuberence.in")) {
        return `${process.env?.BASE_URL}/`;
    } else {
        return `${process.env?.BASE_URL}:${process.env?.PORT}/`;
    }
}

export const sleep = (ms: number) => {
    return new Promise((resolve) => setTimeout(resolve, ms));
};

export const checkDate = (date: Date) => {
    const check = new Date(date);
    if (String(check) == "Invalid Date") {
        return false;
    }
    return true;
};

export function getDayOfWeek(day: string): number {
    const lowerCaseDay = day.toLowerCase();

    switch (lowerCaseDay) {
        case "sunday":
            return 0;
        case "monday":
            return 1;
        case "tuesday":
            return 2;
        case "wednesday":
            return 3;
        case "thursday":
            return 4;
        case "friday":
            return 5;
        case "saturday":
            return 6;
        default:
            return -1; // Return Sunday for invalid input
    }
}

export function formatAMPM(date: Date): string {
    var hours = date.getHours();
    var minutes = date.getMinutes();
    var ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    var strTime =
        String(hours).padStart(2, "0") +
        ":" +
        String(minutes).padStart(2, "0") +
        " " +
        ampm;
    return strTime;
}

export async function convertToObjectID (id: string) {
    //Mongoose v8 onwards
    // if(id.length === 12) throw new Error("Length of 12 is not allowed.")
    
    return new Types.ObjectId(id);
}

