
const isNotificationSupported = () => {
  return (
    typeof window !== "undefined" &&
    "Notification" in window
  );
};

// Request notification permission
export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) {
    console.warn("Browser notifications are not supported");
    return "unsupported";
  }

  if (Notification.permission === "granted") {
    return "granted";
  }

  if (Notification.permission === "denied") {
    return "denied";
  }

  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (error) {
    console.error("Notification permission error:", error);
    return "denied";
  }
};

// Show browser notification
export const showNotification = ({
  title = "New Message",
  body = "You have received a new message",
  icon = "/favicon.ico",
  tag = "chat-message",
  onClick,
} = {}) => {
  if (!isNotificationSupported()) {
    return null;
  }

  if (Notification.permission !== "granted") {
    return null;
  }

  // Avoid showing notification when tab is active
  if (document.visibilityState === "visible") {
    return null;
  }

  try {
    const notification = new Notification(title, {
      body,
      icon,
      tag,
      silent: false,
    });

    notification.onclick = () => {
      window.focus();

      if (typeof onClick === "function") {
        onClick();
      }

      notification.close();
    };

    return notification;
  } catch (error) {
    console.error("Unable to show notification:", error);
    return null;
  }
};

// Get current notification permission
export const getNotificationPermission = () => {
  if (!isNotificationSupported()) {
    return "unsupported";
  }

  return Notification.permission;
};
