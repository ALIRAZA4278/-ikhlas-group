// Password rules for new passwords (applicant set-password and staff change-password).
export function passwordRules(minLength: number) {
  return [
    { label: `At least ${minLength} characters`, test: (p: string) => p.length >= minLength },
    { label: "One capital letter (A–Z)", test: (p: string) => /[A-Z]/.test(p) },
    { label: "One number (0–9)", test: (p: string) => /\d/.test(p) },
    { label: "One special character (!@#$…)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
  ];
}

/** Returns an error message, or null when the password meets every rule. */
export function checkPassword(password: string, minLength: number): string | null {
  const failed = passwordRules(minLength).filter((r) => !r.test(password));
  return failed.length ? `Password needs: ${failed.map((r) => r.label.charAt(0).toLowerCase() + r.label.slice(1)).join(", ")}.` : null;
}
