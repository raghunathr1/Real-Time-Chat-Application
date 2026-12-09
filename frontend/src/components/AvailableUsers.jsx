import { FiMessageCircle } from "react-icons/fi";
import "./AvailableUsers.css";

function AvailableUsers({
  users = [],
  onSelectUser,
}) {
  if (!users.length) {
    return (
      <div className="available-users-empty">
        No users available
      </div>
    );
  }

  return (
    <div className="available-users">
      <div className="available-users-list">
        {users.map((user) => (
          <div
            className="available-user-item"
            key={user._id}
          >
            {/* User Avatar */}
            <div className="available-user-avatar">
              {user.username?.charAt(0)?.toUpperCase() || "U"}
            </div>

            {/* User Information */}
            <div className="available-user-info">
              <p className="available-user-name">
                {user.username}
              </p>

              <span
                className={`available-user-status ${
                  user.isOnline ? "online" : ""
                }`}
              >
                {user.isOnline ? "Online" : "Offline"}
              </span>
            </div>

            {/* Start Chat */}
            <button
              type="button"
              className="available-user-action"
              onClick={() => onSelectUser?.(user)}
              title={`Chat with ${user.username}`}
            >
              <FiMessageCircle />
              <span>Chat</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default AvailableUsers;
