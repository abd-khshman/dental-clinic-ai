// Finds the country of a visitor from their address (IP), to know if they can use the assistant.
// The search is inside this server, so the address is not sent to any other service.
import geoip from 'geoip-country';

// The terms of Gemini's free tier do not allow offering it to users in these countries.
const BLOCKED_COUNTRIES = new Set([
  // European Union
  ...['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU'],
  ...['IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'],
  // The rest of the European Economic Area: Iceland, Liechtenstein and Norway
  ...['IS', 'LI', 'NO'],
  // Switzerland and the United Kingdom
  ...['CH', 'GB'],
]);

// An unknown country is allowed. For example, localhost has no country.
export function canUseAssistant(ip) {
  const country = geoip.lookup(ip)?.country;
  return !BLOCKED_COUNTRIES.has(country);
}
