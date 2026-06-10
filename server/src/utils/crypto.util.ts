import crypto from "crypto";

const createHashFromKey = (key: string): Buffer => {
    return crypto.createHash("sha256").update(key).digest();
};

// Encrypt function
const Encrypt = (text: string, ENCRYPTION_KEY: string) => {
    let iv = crypto.randomBytes(16);
    let cipher = crypto.createCipheriv(
        "aes-256-cbc",
        createHashFromKey(ENCRYPTION_KEY),
        iv
    );
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString("hex") + ":" + encrypted.toString("hex");
};

// Decrypt function
const Decrypt = (text: string, ENCRYPTION_KEY: string) => {
    let textParts: string[] = text.split(":");
    let iv = Buffer.from(textParts.shift()!, "hex");
    let encryptedText = Buffer.from(textParts.join(":"), "hex");
    let decipher = crypto.createDecipheriv(
        "aes-256-cbc",
        createHashFromKey(ENCRYPTION_KEY),
        iv
    );
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
};

const EncryptObject = (obj: any = {}, ENCRYPTION_KEY: string) => {
    const serializedPayload = JSON.stringify(obj);
    return Encrypt(serializedPayload, ENCRYPTION_KEY);
};

const DecryptObject = (text: string, ENCRYPTION_KEY: string) => {
    const decryptedPayload = Decrypt(text, ENCRYPTION_KEY);
    return JSON.parse(decryptedPayload);
};

export { Encrypt, Decrypt, EncryptObject, DecryptObject };