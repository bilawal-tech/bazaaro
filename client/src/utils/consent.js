// Cookie banner ka jawab (localStorage 'cookieConsent': 'all' ya 'essential').
export const CONSENT_KEY = 'cookieConsent';

// "essential" chuna ho to PageViewTracker analytics events nahi bhejta.
export function analyticsAllowed() {
  try {
    return localStorage.getItem(CONSENT_KEY) !== 'essential';
  } catch {
    return true;
  }
}

export function hasChosen() {
  try {
    return !!localStorage.getItem(CONSENT_KEY);
  } catch {
    return false;
  }
}
