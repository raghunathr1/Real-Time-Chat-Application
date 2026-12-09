import {
  FiCheck,
  FiDownload,
  FiFile,
} from "react-icons/fi";

import "./MessageBubble.css";

function MessageBubble({ message, isOwnMessage }) {
  const formatTime = (date) => {
    if (!date) return "";

    const messageDate = new Date(date);

    if (Number.isNaN(messageDate.getTime())) return "";

    return messageDate.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const attachment = message.attachment;
  const mimeType = attachment?.mimeType || attachment?.mimetype || "";

  const messageType =
    message.messageType ||
    (mimeType.startsWith("image/")
      ? "image"
      : attachment
        ? "file"
        : "text");

  const isDelivered = message.isDelivered || message.isRead;
  const isRead = message.isRead;

  const formatFileSize = (bytes) => {
    if (!bytes || bytes < 0) return "";

    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div
      className={`message-row ${
        isOwnMessage ? "own-message" : "other-message"
      }`}
    >
      <div className="message-bubble">
        {messageType === "image" && attachment?.url && (
          <a
            href={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            className="message-image-link"
          >
            <img
              src={attachment.url}
              alt={attachment.originalName || "Shared image"}
              className="message-image"
              loading="lazy"
            />
          </a>
        )}

        {messageType === "file" && attachment?.url && (
          <a
            href={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            className="message-file"
          >
            <span className="message-file-icon">
              <FiFile size={22} />
            </span>

            <span className="message-file-details">
              <strong>
                {attachment.originalName || "Shared file"}
              </strong>

              <small>
                {formatFileSize(attachment.size)}
              </small>
            </span>

            <FiDownload className="message-file-download" />
          </a>
        )}

        {message.text && (
          <p className="message-text">{message.text}</p>
        )}

        <div className="message-meta">
          <span>{formatTime(message.createdAt)}</span>

          {isOwnMessage && (
            <span
              className={`message-ticks ${
                isRead
                  ? "read"
                  : isDelivered
                    ? "delivered"
                    : "sent"
              }`}
              title={
                isRead
                  ? "Read"
                  : isDelivered
                    ? "Delivered"
                    : "Sent"
              }
            >
              <FiCheck className="tick-one" />

              {isDelivered && (
                <FiCheck className="tick-two" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default MessageBubble;