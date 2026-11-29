import { sportTerms } from './sport-workspace';

/** Match interface and system messages to the terminology of the selected sport. */
export function participantText(text: string, sportId: string): string {
  const terms = sportTerms(sportId);
  return requestErrorText(text).replace(/\b(athletes|players|athlete|player)\b/gi, word => {
    const plural = /s$/i.test(word);
    const replacement = plural ? terms.participants.toLowerCase() : terms.participant;
    return /^[A-Z]/.test(word) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement;
  });
}

/** Explain server failures without exposing protocol or database implementation details. */
export function requestErrorText(message: string): string {
  const messages: Record<string, string> = {
    'Use application/json.': 'The request could not be sent. Refresh the page and try again.',
    'Invalid JSON.': 'The submitted data could not be read. Refresh the page and try again.',
    'Invalid request.': 'The request could not be processed. Refresh the page and try again.',
    'Invalid workspace.': 'Check the record details and try again.',
    'Origin not allowed.': 'This address cannot access the academy server. Open the portal from its usual address.',
    'Workspace unavailable.': 'Academy records are unavailable. Try again shortly.',
    'The database is unavailable. Check database migrations and retry.': 'Academy records are unavailable. Contact your administrator if this continues.',
    'Workspace exceeds the 2 MB request limit.': 'These records exceed the 2 MB limit.',
    'This workspace changed in another session. Reload the latest records before saving.': 'These records changed in another session. Reload before saving.',
    'Request failed.': 'The request could not be completed. Try again.',
    'Hosted sign-in is managed by the platform.': 'Use Continue with ChatGPT to sign in.',
    'Continue with the hosted sign-in provider.': 'Use Continue with ChatGPT to sign in.',
    'Manage your password with your sign-in provider.': 'Manage your password through ChatGPT.',
    'Set an initial password for the local account.': 'Enter an initial password for this account.',
  };
  if (/Too big: expected string/.test(message)) return 'One of the fields is too long. Shorten it and try again.';
  if (/Too small: expected string/.test(message)) return 'A required field is empty or too short. Check the form and try again.';
  if (/Invalid (?:input|option):/.test(message)) return 'Some details are missing or invalid. Check the form and try again.';
  if (/Invalid (?:email|URL|url)/.test(message)) return 'Enter a valid email address or video URL.';
  return messages[message] ?? message;
}
