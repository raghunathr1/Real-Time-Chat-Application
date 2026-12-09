import {
  FiUsers,
  FiPlus,
  FiMessageCircle,
} from "react-icons/fi";

import "./GroupList.css";

function GroupList({
  groups = [],
  selectedGroup,
  onSelectGroup,
  onCreateGroup,
  loading = false,
}) {
  const selectedGroupId = selectedGroup?._id?.toString();

  const getLastMessage = (group) => {
    const message = group.lastMessage;

    if (!message) return "No messages yet";

    const sender = message.sender?.username || "Someone";

    const preview =
      message.text ||
      (message.messageType === "image"
        ? "Photo"
        : message.attachment?.originalName || "Attachment");

    return `${sender}: ${preview}`;
  };

  if (loading) {
    return (
      <div className="group-list-loading">
        Loading groups...
      </div>
    );
  }

  return (
    <section className="group-list-section">
      <div className="group-list-heading">
        <div className="group-list-title">
          <FiUsers />
          <h3>My Groups</h3>
          <span>{groups.length}</span>
        </div>

        <button
          type="button"
          className="group-create-button"
          onClick={onCreateGroup}
          title="Create new group"
        >
          <FiPlus />
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="group-list-empty">
          <FiUsers />
          <p>No groups yet</p>

          <button
            type="button"
            onClick={onCreateGroup}
          >
            Create your first group
          </button>
        </div>
      ) : (
        <div className="group-list-items">
          {groups.map((group) => {
            const groupId = group._id?.toString();
            const isSelected = selectedGroupId === groupId;
            const unreadCount = Number(group.unreadCount) || 0;

            return (
              <button
                type="button"
                key={groupId}
                className={`group-list-item ${
                  isSelected ? "active" : ""
                }`}
                onClick={() => onSelectGroup?.(group)}
              >
                <div className="group-list-avatar">
                  {group.groupImage ? (
                    <img
                      src={group.groupImage}
                      alt={group.name}
                    />
                  ) : (
                    <FiUsers />
                  )}
                </div>

                <div className="group-list-info">
                  <div className="group-list-name">
                    <span>{group.name}</span>

                    {unreadCount > 0 && (
                      <small className="group-unread-badge">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </small>
                    )}
                  </div>

                  <p>{getLastMessage(group)}</p>
                </div>

                <FiMessageCircle className="group-list-chat-icon" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default GroupList;