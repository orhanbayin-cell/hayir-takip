import * as OTPAuth from "otpauth";

export function generateTotp(label: string, secret?: string) {
  const base32Secret = secret ?? new OTPAuth.Secret({ size: 20 }).base32;
  const totp = new OTPAuth.TOTP({
    issuer: "Hayır Takip",
    label,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(base32Secret)
  });
  return { secret: base32Secret, uri: totp.toString(), totp };
}

export function verifyTotp(secret: string, token: string) {
  const { totp } = generateTotp("Yönetici", secret);
  return totp.validate({ token: token.replace(/\s/g, ""), window: 1 }) !== null;
}
