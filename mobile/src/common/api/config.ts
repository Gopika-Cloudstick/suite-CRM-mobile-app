// The app always talks to the hosted Urban Club backend. No local/LAN servers.
const HOSTED_API_URL = "https://api.urbanclubindia.in/api/v1";
export const API_URL = HOSTED_API_URL;
export const FILES_URL = API_URL.replace(/\/api\/v1$/, "");
