import "server-only";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;
// Compared against when an email doesn't exist, so response time doesn't reveal valid emails.
const DUMMY_HASH = "$2b$12$xglbCLIS3sn9FZwOM6Mo4.q8pJsCVOGBnTegSFNzU17WOeNX1iJcm";

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, hash: string | null | undefined) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}
