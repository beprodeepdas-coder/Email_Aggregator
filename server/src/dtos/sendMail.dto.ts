export interface SendMailDto {
  profileId: string;
  to:        string;
  subject:   string;
  bodyHtml:  string;
  cc?:       string;
  bcc?:      string;
}