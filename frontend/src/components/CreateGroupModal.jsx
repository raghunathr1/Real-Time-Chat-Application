import { useEffect, useState } from "react";
import {
  FiUsers,
  FiSearch,
  FiX,
  FiCheck,
} from "react-icons/fi";

import "./CreateGroupModal.css";

function CreateGroupModal({
  isOpen,
  onClose,
  users = [],
  onCreateGroup,
  loading = false,
}) {
  const [groupName, setGroupName] = useState("");
  const [search, setSearch] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape" && !loading) {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, loading, onClose]);

  useEffect(() => {
    if (isOpen) {
      setGroupName("");
      setSearch("");
      setSelectedMembers([]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredUsers = users.filter((user) =>
    user.username?.toLowerCase().includes(search.toLowerCase())
  );

  const toggleMember = (userId) => {
    setSelectedMembers((previous) =>
      previous.includes(userId)
        ? previous.filter((id) => id !== userId)
        : [...previous, userId]
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const name = groupName.trim();

    if (!name || selectedMembers.length < 2 || loading) {
      return;
    }

    await onCreateGroup?.({
      name,
      members: selectedMembers,
    });
  };

  return (
    <div
      className="create-group-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !loading
        ) {
          onClose?.();
        }
      }}
    >
      <div
        className="create-group-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-group-title"
      >
        <div className="create-group-header">
          <div className="create-group-heading">
            <div className="create-group-icon">
              <FiUsers />
            </div>

            <div>
              <h2 id="create-group-title">Create New Group</h2>
              <p>Start a conversation with multiple people</p>
            </div>
          </div>

          <button
            type="button"
            className="create-group-close"
            onClick={onClose}
            disabled={loading}
            aria-label="Close"
          >
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="create-group-body">

            {/* Group Name */}
            <div className="create-group-field">
              <label htmlFor="group-name">
                Group Name
              </label>

              <input
                id="group-name"
                type="text"
                placeholder="Enter group name"
                value={groupName}
                onChange={(event) =>
                  setGroupName(event.target.value)
                }
                maxLength={50}
                required
                disabled={loading}
              />

              <span className="create-group-hint">
                Maximum 50 characters
              </span>
            </div>

            {/* Search Users */}
            <div className="create-group-members-heading">
              <div>
                <h3>Select Members</h3>
                <p>Select at least two other users</p>
              </div>

              <span className="selected-member-count">
                {selectedMembers.length} selected
              </span>
            </div>

            <div className="create-group-search">
              <FiSearch />

              <input
                type="text"
                placeholder="Search users..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                disabled={loading}
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <FiX />
                </button>
              )}
            </div>

            {/* Members List */}
            <div className="create-group-users">
              {filteredUsers.length === 0 ? (
                <div className="create-group-empty">
                  No users found
                </div>
              ) : (
                filteredUsers.map((user) => {
                  const userId = user._id?.toString();
                  const isSelected =
                    selectedMembers.includes(userId);

                  return (
                    <button
                      type="button"
                      key={userId}
                      className={`create-group-user ${
                        isSelected ? "selected" : ""
                      }`}
                      onClick={() => toggleMember(userId)}
                      disabled={loading || !userId}
                    >
                      <div className="create-group-user-avatar">
                        {user.username?.charAt(0)?.toUpperCase() || "U"}
                      </div>

                      <div className="create-group-user-info">
                        <span>{user.username}</span>

                        <small
                          className={
                            user.isOnline ? "online" : ""
                          }
                        >
                          {user.isOnline ? "Online" : "Offline"}
                        </small>
                      </div>

                      <div className="create-group-checkbox">
                        {isSelected && <FiCheck />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {selectedMembers.length < 2 && (
              <p className="create-group-validation">
                Select at least 2 members. You will be added
                automatically as the group admin.
              </p>
            )}
          </div>

          <div className="create-group-footer">
            <button
              type="button"
              className="create-group-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="create-group-submit"
              disabled={
                loading ||
                !groupName.trim() ||
                selectedMembers.length < 2
              }
            >
              {loading ? "Creating..." : "Create Group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateGroupModal;
