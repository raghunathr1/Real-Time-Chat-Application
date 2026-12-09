
import {
  FiFile,
  FiMessageCircle,
  FiUser,
} from "react-icons/fi";

import "./ConversationList.css";

function ConversationList({
  conversations = [],
  selectedUser,
  currentUserId,
  onSelectUser,
  loading = false,
}) {
  const formatTime = (date) => {
    if (!date) return "";

    const messageDate = new Date(date);

    if (isNaN(messageDate.getTime())) return "";

    const today = new Date();

    if (
      messageDate.toDateString() === today.toDateString()
    ) {
      return messageDate.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (
      messageDate.toDateString() ===
      yesterday.toDateString()
    ) {
      return "Yesterday";
    }

    return messageDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });
  };

  const getLastMessage = (conversation) => {
    const lastMessage = conversation.lastMessage;

    if (!lastMessage) {
      return "Start a conversation";
    }

    const senderId =
      lastMessage.senderId?._id ||
      lastMessage.senderId ||
      lastMessage.sender?._id ||
      lastMessage.sender;

    const isOwnMessage =
      senderId &&
      currentUserId &&
      senderId.toString() === currentUserId.toString();

    let preview = lastMessage.text || "";

    if (!preview && lastMessage.messageType === "image") {
      preview = "Photo";
    } else if (
      !preview &&
      (lastMessage.messageType === "file" ||
        lastMessage.attachment)
    ) {
      preview = "File attachment";
    }

    if (!preview) {
      preview = "Message";
    }

    return isOwnMessage ? `You: ${preview}` : preview;
  };

  if (loading) {
    return (
      <div className="conversation-list">
        <div className="conversation-empty">
          Loading conversations...
        </div>
      </div>
    );
  }

  if (!conversations.length) {
    return (
      <div className="conversation-list">
        <div className="conversation-empty">
          <FiMessageCircle size={30} />

          <p>No conversations yet</p>

          <span>
            Start a new chat to begin messaging.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="conversation-list">
      {conversations.map((conversation) => {
        const chatUser = conversation.user;

        if (!chatUser) return null;

        const isSelected =
          selectedUser?._id?.toString() ===
          chatUser._id?.toString();

        const unreadCount =
          Number(conversation.unreadCount) || 0;

        const lastMessage = conversation.lastMessage;

        return (
          <button
            type="button"
            key={chatUser._id}
            className={`conversation-item ${
              isSelected ? "selected" : ""
            }`}
            onClick={() => onSelectUser?.(chatUser)}
          >
            {/* User avatar */}
            <span className="conversation-avatar">
              {chatUser.username ? (
                chatUser.username.charAt(0).toUpperCase()
              ) : (
                <FiUser />
              )}
            </span>

            {/* Conversation details */}
            <span className="conversation-details">
              <span className="conversation-top">
                <strong>{chatUser.username}</strong>

                <span className="conversation-time">
                  {formatTime(
                    lastMessage?.createdAt ||
                    conversation.updatedAt
                  )}
                </span>
              </span>

              <span className="conversation-bottom">
                <span
                  className={`conversation-last-message ${
                    unreadCount > 0
                      ? "unread-message"
                      : ""
                  }`}
                >
                  {getLastMessage(conversation)}
                </span>

                {unreadCount > 0 && (
                  <span className="unread-count-badge">
                    {unreadCount > 99
                      ? "99+"
                      : unreadCount}
                  </span>
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default ConversationList;
