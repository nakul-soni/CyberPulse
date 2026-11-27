export interface CweEntry {
  id: string;
  name: string;
  plain: string;
  glossary?: string;
}

export const CWE: Record<string, CweEntry> = {
  'CWE-79': { id: 'CWE-79', name: 'Cross-site scripting (XSS)', plain: 'The web app shows user input without making it safe, so attackers can run scripts in other users’ browsers.', glossary: 'xss' },
  'CWE-787': { id: 'CWE-787', name: 'Out-of-bounds write', plain: 'The program writes past the end of a memory buffer, which can corrupt memory and lead to code execution.', glossary: 'memory-corruption' },
  'CWE-89': { id: 'CWE-89', name: 'SQL injection', plain: 'User input is glued into database queries, so attackers can make the database run their commands.', glossary: 'sql-injection' },
  'CWE-352': { id: 'CWE-352', name: 'Cross-site request forgery (CSRF)', plain: 'A malicious site can make your browser send actions to another site where you’re logged in, without you noticing.' },
  'CWE-22': { id: 'CWE-22', name: 'Path traversal', plain: 'File paths from users aren’t checked, so "../" tricks reach files outside the allowed folder.', glossary: 'path-traversal' },
  'CWE-125': { id: 'CWE-125', name: 'Out-of-bounds read', plain: 'The program reads memory it shouldn’t, which can leak secrets or crash it.', glossary: 'memory-corruption' },
  'CWE-78': { id: 'CWE-78', name: 'OS command injection', plain: 'User input ends up in operating-system commands, letting attackers run their own commands.', glossary: 'command-injection' },
  'CWE-416': { id: 'CWE-416', name: 'Use after free', plain: 'The program keeps using memory after releasing it; attackers can place their own data there to hijack execution.', glossary: 'memory-corruption' },
  'CWE-862': { id: 'CWE-862', name: 'Missing authorization', plain: 'The app doesn’t check whether the user is allowed to perform an action.', glossary: 'least-privilege' },
  'CWE-434': { id: 'CWE-434', name: 'Unrestricted file upload', plain: 'Attackers can upload dangerous files (like web shells) that the server then runs.', glossary: 'backdoor' },
  'CWE-94': { id: 'CWE-94', name: 'Code injection', plain: 'Input is treated as code and executed by the application.', glossary: 'command-injection' },
  'CWE-20': { id: 'CWE-20', name: 'Improper input validation', plain: 'The app doesn’t properly check input, opening the door to many other bugs.' },
  'CWE-77': { id: 'CWE-77', name: 'Command injection', plain: 'Input is used to build commands without neutralizing special characters.', glossary: 'command-injection' },
  'CWE-287': { id: 'CWE-287', name: 'Improper authentication', plain: 'The app doesn’t correctly prove who a user is, so attackers can log in as others.', glossary: 'authentication-bypass' },
  'CWE-269': { id: 'CWE-269', name: 'Improper privilege management', plain: 'Permissions are assigned or checked incorrectly, letting users gain more power than intended.', glossary: 'privilege-escalation' },
  'CWE-502': { id: 'CWE-502', name: 'Deserialization of untrusted data', plain: 'The app loads data objects from untrusted sources, which can be crafted to run code.', glossary: 'deserialization' },
  'CWE-200': { id: 'CWE-200', name: 'Exposure of sensitive information', plain: 'Sensitive data is shown to people who shouldn’t see it.' },
  'CWE-863': { id: 'CWE-863', name: 'Incorrect authorization', plain: 'Permission checks exist but are wrong, letting users access what they shouldn’t.', glossary: 'least-privilege' },
  'CWE-918': { id: 'CWE-918', name: 'Server-side request forgery (SSRF)', plain: 'Attackers make the server send requests to internal systems or cloud metadata endpoints.', glossary: 'ssrf' },
  'CWE-119': { id: 'CWE-119', name: 'Memory buffer errors', plain: 'Operations go beyond the bounds of a memory buffer.', glossary: 'memory-corruption' },
  'CWE-476': { id: 'CWE-476', name: 'NULL pointer dereference', plain: 'The program uses an empty pointer and crashes, usually causing denial of service.' },
  'CWE-798': { id: 'CWE-798', name: 'Hard-coded credentials', plain: 'Passwords or keys are built into the software and can be extracted by anyone.', glossary: 'secrets-exposure' },
  'CWE-190': { id: 'CWE-190', name: 'Integer overflow', plain: 'A number gets too big and wraps around, leading to memory bugs or logic errors.', glossary: 'memory-corruption' },
  'CWE-400': { id: 'CWE-400', name: 'Uncontrolled resource consumption', plain: 'Attackers can exhaust CPU, memory or connections to make a service unavailable.', glossary: 'ddos' },
  'CWE-306': { id: 'CWE-306', name: 'Missing authentication for critical function', plain: 'An important function can be used without logging in at all.', glossary: 'authentication-bypass' },
  'CWE-284': { id: 'CWE-284', name: 'Improper access control', plain: 'Access to a resource isn’t restricted correctly.', glossary: 'least-privilege' },
  'CWE-121': { id: 'CWE-121', name: 'Stack-based buffer overflow', plain: 'Writing too much data into a buffer on the stack can overwrite control data and hijack execution.', glossary: 'memory-corruption' },
  'CWE-122': { id: 'CWE-122', name: 'Heap-based buffer overflow', plain: 'Writing past a buffer on the heap corrupts memory and can lead to code execution.', glossary: 'memory-corruption' },
  'CWE-639': { id: 'CWE-639', name: 'Insecure direct object reference (IDOR)', plain: 'Changing an ID in a request (like a URL number) gives access to someone else’s data.' },
  'CWE-601': { id: 'CWE-601', name: 'Open redirect', plain: 'A site can be made to forward users to any URL, which helps phishing look legitimate.', glossary: 'phishing' },
  'CWE-611': { id: 'CWE-611', name: 'XML external entity (XXE)', plain: 'Unsafe XML parsing lets attackers read files or reach internal systems.' },
  'CWE-843': { id: 'CWE-843', name: 'Type confusion', plain: 'The program treats data as the wrong type, a common source of browser exploits.', glossary: 'memory-corruption' },
  'CWE-288': { id: 'CWE-288', name: 'Authentication bypass using an alternate path', plain: 'There’s another route into the system that skips the login check.', glossary: 'authentication-bypass' },
  'CWE-290': { id: 'CWE-290', name: 'Authentication bypass by spoofing', plain: 'The system trusts information an attacker can fake, like a header or IP address.', glossary: 'authentication-bypass' },
  'CWE-347': { id: 'CWE-347', name: 'Improper verification of cryptographic signature', plain: 'Signed data (like SSO tokens or updates) isn’t verified properly, so forgeries are accepted.', glossary: 'sso' },
};

export function explainCwe(id: string): CweEntry | null {
  return CWE[id] ?? null;
}
