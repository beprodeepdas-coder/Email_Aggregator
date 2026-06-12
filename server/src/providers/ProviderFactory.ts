// src/providers/ProviderFactory.ts
import { IProfile } from '../models/profile.model';
import { MailProvider } from './interfaces/MailProvider';
import { GmailProvider } from './gmail/GmailProvider';
import { ImapProvider } from './imap/ImapProvider';


export class ProviderFactory {
  static create(profile: IProfile): MailProvider {
    switch (profile.provider) {
      case 'gmail':
        return new GmailProvider(profile);
      case 'imap':
        return new ImapProvider(profile);
      default:
        throw new Error(`Unsupported provider: ${profile.provider}`);
    }
  }
}