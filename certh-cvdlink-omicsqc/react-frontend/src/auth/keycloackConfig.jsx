// src/keycloak.js
import Keycloak from "keycloak-js";
const kcUrl = import.meta.env.VITE_API_KEYCLOAK_URL
const kcRealm = import.meta.env.VITE_API_KEYCLOAK_REALM
const kcClientId = import.meta.env.VITE_API_KEYCLOAK_CLIENT_ID
// how about you .env this at some point :)
const keycloak = new Keycloak({
  url: kcUrl, // KEYCLOAK URL
  realm: kcRealm, // REALM NAME
  clientId: kcClientId, //CLIENT NAME
  
});

export default keycloak;