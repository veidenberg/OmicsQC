// utils/roleRedirect.js
export function getHomeRoute(user) {
  if (!user) return '/login';
  if (user.roles.includes('ADMIN')) return '/feedback/view';
  if (user.roles.includes('RESEARCHER')) return '/models';
  if (user.roles.includes('CLINICIAN')) return '/models';
  return '/home';
}