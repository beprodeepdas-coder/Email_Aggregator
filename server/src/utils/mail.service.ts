import { Transporter, createTransport } from "nodemailer";

// import key from "../gsuite-key.json";
import Mail from "nodemailer/lib/mailer";
import { logger } from "../utils/logger.util";
import { UserDto } from "../dtos/user.dto";

import { getEmailHTML} from "./email.util";

let transporter: Transporter;
if (String(process.env.MAIL_SERVICE) === "gmail") {
    // const key = require('../gsuite-key.json');
    transporter = createTransport({
        host: String(process.env.MAIL_HOST),
        port: Number(process.env.MAIL_PORT) || 465,
        secure: true,
        auth: {
            type: "OAuth2",
            user: String(process.env.MAIL_ID),
            // serviceClient: key.client_id,
            // privateKey: key.private_key,
        },
    });
} else {
    transporter = createTransport({
        name: String(process.env.MAIL_SENDER_NAME),
        host: String(process.env.MAIL_HOST),
        port: 587,
        secure: false,
        auth: {
            user: String(process.env.MAIL_ID),
            pass: String(process.env.MAIL_PASS),
        },
        tls: {
            rejectUnauthorized: false,
        },
    });
}

export const sendMailHtml = async (
    emailAddress: string,
    emailSubject: string,
    data: Partial<UserDto> & { link_text: string, message: string, link_url: string, preheader: string}
) => {
    let mailOptions: Mail.Options = {
        from: `${String(process.env. MAIL_SENDER_NAME)} <${String(process.env.MAIL_ID)}>`,
        to: emailAddress,
        cc: `${String(process.env.CC_MAIL_ID)}`,
        replyTo: `${String(process.env.REPLY_MAIL_ID)}`,
        subject: emailSubject,
        html: getEmailHTML(data.name, data.message, data.link_text, data.link_url, data.preheader)
    };

    await transporter.verify();
    transporter.sendMail(mailOptions, function (error: any, info: any) {
        if (error) {
            logger.error(error);
        } else {
            const acceptedString = info.accepted.join(", ");
            const rejectedString = info.rejected.join(", ");

            const result = `Accepted: ${acceptedString} | Rejected: ${rejectedString}`;
            logger.info(result);
            return true;
        }
    });
};

