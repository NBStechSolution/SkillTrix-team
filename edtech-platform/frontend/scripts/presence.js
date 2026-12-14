import { io } from "https://cdn.socket.io/4.7.5/socket.io.esm.min.js";
import { getIdToken, getSocketUrl, waitForAuthUser } from "./api.js";

let sharedSocket = null;
let initPromise = null;

export async function getAuthenticatedSocket() {
    if (sharedSocket) return sharedSocket;
    if (initPromise) return initPromise;

    initPromise = (async () => {
        const fbUser = await waitForAuthUser();
        if (!fbUser) return null;
        const token = await getIdToken();
        if (!token) return null;

        const socket = io(getSocketUrl(), {
            auth: { token },
            reconnectionAttempts: 5,
        });

        socket.on("presence_update", (activeUsersList) => {
            const onlineUsers = {};
            (activeUsersList || []).forEach((u) => {
                const userId = u.uid || u.name;
                onlineUsers[userId] = u;
            });
            localStorage.setItem("online_users", JSON.stringify(onlineUsers));
            document.dispatchEvent(new CustomEvent("presence_updated", { detail: activeUsersList }));
        });

        socket.on("connect", () => {
            socket.emit("user_join");
        });

        socket.on("connect_error", (err) => {
            console.warn("Socket auth/connection warning:", err.message);
        });

        sharedSocket = socket;
        window.skilltrixSocket = socket;
        return socket;
    })();

    return initPromise;
}

window.isUserOnline = function (identifierOrName) {
    if (!identifierOrName) return false;
    const onlineRaw = localStorage.getItem("online_users");
    if (!onlineRaw) return false;
    try {
        const users = JSON.parse(onlineRaw);
        if (users[identifierOrName]) return true;
        for (const uid in users) {
            if (users[uid].name === identifierOrName) return true;
        }
    } catch (_) {}
    return false;
};

// Initialize presence automatically for authenticated sessions
getAuthenticatedSocket();
