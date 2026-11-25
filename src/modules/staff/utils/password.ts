export const MIN_PASSWORD = 8;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Mirrors the web rule: at least 8 characters. Returns an error message, or "" when valid. */
export function passwordError(value: string): string {
	return value.length < MIN_PASSWORD ? `The password must be at least ${MIN_PASSWORD} characters` : "";
}

/** Demo stand-in for the server-generated password: 10 characters, no look-alikes. */
export function generatePassword(): string {
	let out = "";
	for (let i = 0; i < 10; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
	return out;
}
