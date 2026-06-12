import crypto from 'crypto';

const ALGORITHM = 'aes-256-cbc';
const KEY = Buffer.from(process.env.ENCRYPTION_KEY ?? '', 'hex');
// ENCRYPTION_KEY must be a 64-char hex string (32 bytes)
// Generate with: node -e "console.log(crypto.randomBytes(32).toString('hex'))"

if (KEY.length !== 32) {
  throw new Error(
    'ENCRYPTION_KEY env var is missing or wrong length. ' +
    'Generate with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
  );
}

export const encryptAppPassword = (plaintext: string): string => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  // Store as iv:encrypted — both needed for decryption
  return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
}

export const decryptAppPassword = (stored: string): string => {
  const [ivHex, encryptedHex] = stored.split(':');
  if (!ivHex || !encryptedHex) {
    throw new Error('Malformed encrypted app password — expected iv:encrypted format');
  }
  const iv = Buffer.from(ivHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString('utf8');
}