/**
 * These are integration tests — they require real credentials.
 * Run manually or in a CI environment with test account secrets.
 * Do NOT hardcode credentials here. Use environment variables.
 *
 * Run with: npx ts-node -e "require('./ProfileVerifier.test')"
 * or wire into your test runner with a separate config.
 */
import { ProfileVerifier } from './ProfileVerifier';
import { encryptAppPassword } from '../utils/encryption';

const runManualTests = async () => {
  const email = process.env.TEST_IMAP_EMAIL!;
  const rawPassword = process.env.TEST_IMAP_PASSWORD!;

  if (!email || !rawPassword) {
    console.error('Set TEST_IMAP_EMAIL and TEST_IMAP_PASSWORD env vars to run these tests');
    process.exit(1);
  }

  const appPassword = encryptAppPassword(rawPassword);

  console.log('\n--- Test: valid IMAP credentials (Yahoo) ---');
  const validImap = await ProfileVerifier.verifyImap({
    email,
    appPassword,
    host: 'imap.mail.yahoo.com',
    port: 993,
    secure: true,
  });
  console.log(validImap);

  console.log('\n--- Test: wrong password ---');
  const badPassword = await ProfileVerifier.verifyImap({
    email,
    appPassword: encryptAppPassword('definitelywrongpassword'),
    host: 'imap.mail.yahoo.com',
    port: 993,
    secure: true,
  });
  console.log(badPassword); // expect ok: false, auth error

  console.log('\n--- Test: bad host ---');
  const badHost = await ProfileVerifier.verifyImap({
    email,
    appPassword,
    host: 'imap.nonexistent.invalid',
    port: 993,
    secure: true,
  });
  console.log(badHost); // expect ok: false, host not found

  console.log('\n--- Test: wrong port (connection refused or timeout) ---');
  const badPort = await ProfileVerifier.verifyImap({
    email,
    appPassword,
    host: 'imap.mail.yahoo.com',
    port: 9999,
    secure: true,
  });
  console.log(badPort); // expect ok: false, connection refused or timeout
}

runManualTests().catch(console.error);