// GitHub sign-in leaves the app, so the page the user wanted (an invite link, for example)
// is kept in this tab's storage until they come back.
const KEY = 'devpulse_return_to';

export const rememberReturnPath = ({ pathname, search }) => {
  try { sessionStorage.setItem(KEY, `${pathname}${search}`); } catch {
    // Without storage the user simply lands on the dashboard.
  }
};

export const takeReturnPath = () => {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return path;
  } catch {
    return null;
  }
};
