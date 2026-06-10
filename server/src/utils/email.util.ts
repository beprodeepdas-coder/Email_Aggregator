export const getEmailHTML = (
    name: string | null = null,
    message: string,
    link_text: string,
    link_url: string,
    preheader: string,
    sender_signature: string = "Mind Webs Ventures"
) => {
    let html = `<html>
        <head>
            <style>
                @media only screen and (max-width: 680px) {
                    .footer {
                        color: #999999 !important;
                    }
                    table[class=body] h1 {
                    font-size: 28px !important;
                    margin-bottom: 10px !important;
                    }
                    table[class=body] p,
                        table[class=body] ul,
                        table[class=body] ol,
                        table[class=body] td,
                        table[class=body] span,
                        table[class=body] a {
                    font-size: 1rem !important;
                    }

                    table[class=body] a.no-fd {
                        font-size: 0.5rem !important;
                    }
                
                    table[class=body] .wrapper,
                        table[class=body] .article {
                    padding: 10px !important;
                    }
                    table[class=body] .content {
                    padding: 0 !important;
                    }
                    table[class=body] .container {
                    padding: 0 !important;
                    width: 100% !important;
                    }
                    table[class=body] .main {
                    border-left-width: 0 !important;
                    border-radius: 10px !important;
                    border-right-width: 0 !important;
                    margin-top: 50px;
                    }
                    table[class=body] .btn table {
                    width: 100% !important;
                    }
                    table[class=body] .btn a {
                    width: 100% !important;
                    }
                    table[class=body] .img-responsive {
                    height: auto !important;
                    max-width: 100% !important;
                    width: auto !important;
                    }
                }

                @media all {
                    .ExternalClass {
                    width: 100%;
                    }
                    .ExternalClass,
                        .ExternalClass p,
                        .ExternalClass span,
                        .ExternalClass font,
                        .ExternalClass td,
                        .ExternalClass div {
                    line-height: 100%;
                    }
                    .apple-link a {
                    color: inherit !important;
                    font-family: inherit !important;
                    font-size: inherit !important;
                    font-weight: inherit !important;
                    line-height: inherit !important;
                    text-decoration: none !important;
                    }
                    #MessageViewBody a {
                    color: inherit;
                    text-decoration: none;
                    font-size: inherit;
                    font-family: inherit;
                    font-weight: inherit;
                    line-height: inherit;
                    }
                    .btn-primary table td:hover {
                    background-color: #34495e !important;
                    }
                    .btn-primary a:hover {
                    background-color: #34495e !important;
                    border-color: #34495e !important;
                    }
                }

                .back{
                    margin:auto;
                    width: 100%;
                    /* background: rgba(0,0,0,.4); */
                    position: absolute;
                    z-index: 2;
                }
                .lay{
                    margin:auto;
                    width: 100%;
                    background: rgba(0,0,0,.4);
                    position: absolute;
                    z-index: 3;
                }
                .no-fd{
                    color: #222222;
                    text-decoration: none;
                    text-transform: uppercase;
                    padding-right: 3px;
                    padding-left: 3px;
                }
            </style>
        </head>
        <body class="" style="font-family: sans-serif; -webkit-font-smoothing: antialiased; font-size: 14px; line-height: 1.4; margin: 0; padding: 0; -ms-text-size-adjust: 100%; -webkit-text-size-adjust: 100%;">
            <div style="background-color:#f6f6f6;">
                <!--[if gte mso 9]>
                <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="mso-width-percent:1000;">
                <v:fill type="frame" src="https://mwv.one/images/email/bg_4.png"color="#f6f6f6" />
                <v:textbox style="mso-fit-shape-to-text:true" inset="0,0,0,0">
                    <![endif]-->
                <table height="100%" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                    <td valign="top" align="center" background="https://mwv.one/images/email/bg_4.png" style="background-repeat:no-repeat; background-position: top center; background-size: 900px;">

                <table border="0" cellpadding="0" cellspacing="0" class="body" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%;">
                <tr>
                    <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;">&nbsp;</td>
                    <td class="container" style="font-family: sans-serif; font-size: 14px; vertical-align: top; display: block; margin: 0 auto; max-width: 580px; padding: 10px; width: 580px;">
                    <div class="content" style="box-sizing: border-box; display: block; margin: 0 auto; max-width: 580px; padding: 10px;">

                        <span class="preheader" style="color: transparent; display: none; height: 0; max-height: 0; max-width: 0; opacity: 0; overflow: hidden; mso-hide: all; visibility: hidden; width: 0;">${preheader}</span>
                        <table class="main" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%; background: #ffffff; border-radius: 3px;">

                        <tr>
                            <td class="wrapper" style="font-family: sans-serif; font-size: 14px; vertical-align: top; box-sizing: border-box; padding: 20px;">
                            <table border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%;">
                                <tr style="text-align: center; align-items: center;"">
                                    <!-- <h1 style="font-family: sans-serif; font-weight: normal; margin: 0; margin-bottom: 10px; text-align: center;">MinD Webs Ventures</h1> -->
                                    <img style="margin-bottom: 10px;" src="https://mwv.one/images/email/header_2.png" width="100%" alt="">
                                </tr>
                                <tr>
                                <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;">
                                    <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Hey <strong> ${name}</strong>,</p>
                                    <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">${message}</p>
                                    <table border="0" cellpadding="0" cellspacing="0" class="btn btn-primary" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%; box-sizing: border-box;">
                                        <tbody>
                                            <tr>
                                            <td align="center" style="font-family: sans-serif; font-size: 14px; vertical-align: top; padding-bottom: 15px;">
                                                <table border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: auto;">
                                                <tbody>
                                                    <tr>
                                                        <td style="font-family: sans-serif; font-size: 1rem; vertical-align: top; background-color: #3498db; border-radius: 5px; text-align: center;">
                                                            <a href="${link_url}" style="display: inline-block; color: #ffffff; background-color: #3498db; border: solid 1px #3498db; border-radius: 5px; box-sizing: border-box; cursor: pointer; text-decoration: none; font-size: 1rem; font-weight: bold; margin: 0; padding: 12px 25px; text-transform: capitalize; border-color: #3498db;">
                                                                ${link_text}
                                                            </a>
                                                        </td>
                                                    </tr>
                                                </tbody>
                                                </table>
                                            </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                    <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 5px;">
                                        Thank You,
                                        <br /><strong>${sender_signature}</strong>
                                    </p>
                                </td>
                                </tr>
                            </table>
                            </td>
                        </tr>
                        <tr>
                            <td>
                                    <div style="text-align: center; padding-left: 5px; padding-right: 5px; margin-bottom: 5px;">
                                        <center><img src="https://mwv.one/images/email/separator_1.png" width="100%" alt=""></center>
                                    </div>

                            </td>
                        </tr>
                        </table>

                        <div class="footer" style="clear: both; margin-top: 10px; text-align: center; width: 100%;">
                        <table border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%;">
                            <tr>
                            <td class="content-block" style="font-family: sans-serif; vertical-align: top; padding-bottom: 12px; padding-top: 10px; font-size: 12px; color: #000000; text-align: center;">
                                <span class="apple-link" style="color: #000000; font-size: 10px; text-align: center;">Mind Webs Ventures</span>
                                <br><br/>Don\'t like these emails? <a href="mailto:technical-desk@mindwebs.org?Subject=Unsubscribe%20From%20Emailing&Body=I%20don\'t%20want%20to%20receive%20any%20further%emails%20because%20" style="text-decoration: underline; color: #000000; font-size: 12px; text-align: center;">Let us know</a>.
                            </td>
                            </tr>
                            
                            <tr>
                                <td class="content-block powered-by" style="font-family: sans-serif; vertical-align: top; padding-bottom: 10px; color: #000000; text-align: center;">
                                    <hr>
                                    <p style="color: #222222; font-size: 7px !important; text-align: justify; text-decoration: none;">
                                        This email and any files transmitted with it are confidential and intended solely for the use of the individual or entity to whom they are addressed. If you have received this email in error please notify the system manager. This message contains confidential information and is intended only for the individual named. If you are not the named addressee you should not disseminate, distribute or copy this e-mail. Please notify the sender immediately by e-mail if you have received this e-mail by mistake and delete this e-mail from your system. If you are not the intended recipient you are notified that disclosing, copying, distributing or taking any action in reliance on the contents of this information is strictly prohibited . The information contained in this mail is propriety and strictly confidential.
                                    </p>
                                </td>
                            </tr>
                        </table>
                        </div>

                    </div>
                    </td>
                    <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;">&nbsp;</td>
                </tr>
                </table>

                    </td>
                </tr>
                </table>
                <!--[if gte mso 9]>
                </v:textbox>
                </v:rect>
                <![endif]-->
            </div>
    </body>
  </html>`;

    return html;
};