import { io } from "socket.io-client";
import { getAuthToken } from "./api";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

let socket = null;

// Connect Socket.IO
export const connectSocket = (token = getAuthToken()) => {
  if (!token) {
    console.error("Socket connection failed: JWT token missing");
    return null;
  }

  // Reuse existing connection
  if (socket?.connected) {
    return socket;
  }

  // Disconnect old socket if needed
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socket = io(SOCKET_URL, {
    auth: {
      token,
    },

    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });

  socket.on("connect", () => {
    console.log("Socket connected:", socket.id);
  });

  socket.on("disconnect", (reason) => {
    console.log("Socket disconnected:", reason);
  });

  socket.on("connect_error", (error) => {
    console.error("Socket connection error:", error.message);
  });

  return socket;
};

// Get current socket instance
export const getSocket = () => {
  return socket;
};

// Check connection
export const isSocketConnected = () => {
  return Boolean(socket?.connected);
};

// Disconnect Socket.IO
export const disconnectSocket = () => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
};