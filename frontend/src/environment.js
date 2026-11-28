const server = process.env.REACT_APP_SERVER_URL;

if (!server) {
    throw new Error("REACT_APP_SERVER_URL is not set. Add it to frontend/.env or your hosting provider's environment variables.");
}

export default server;