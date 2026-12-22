// Full address of a page in the web app. Its routes live after the "#", so a link without it opens the login page.
const frontendUrl = (route) => `${process.env.FRONTEND_URL || 'http://localhost:5173'}/#${route}`;

module.exports = { frontendUrl };
