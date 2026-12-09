import { useEffect, useState } from "react";
import {
  FiX,
  FiUsers,
  FiUserPlus,
  FiSearch,
  FiShield,
  FiCheck,
} from "react-icons/fi";

import "./GroupInfoModal.css";

const getId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value._id?.toString?.() || value.id?.toString?.() || "";
};

function GroupInfoModal({
  isOpen,
  group,
  currentUserId,
  users = [],
  loading = false,
  usersLoading = false,
  adding = false,
  onClose,
  onAddMembers,
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState([]);

  const members = group?.members || [];
  const adminId = getId(group?.admin);
  const isAdmin = adminId === getId(currentUserId);

  const existing = new Set(members.map(getId));

  const available = users.filter(
    (item) =>
      !existing.has(getId(item)) &&
      item.username?.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    if (!isOpen) {
      setShowAdd(false);
      setSearch("");
      setPicked([]);
    }
  }, [isOpen]);

  useEffect(() => {
    setShowAdd(false);
    setSearch("");
    setPicked([]);
  }, [group?._id]);

  if (!isOpen) return null;

  const toggleUser = (id) => {
    setPicked((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  };

  const submitMembers = async () => {
    if (!picked.length || adding) return;

    const success = await onAddMembers?.({
      groupId: getId(group),
      members: picked,
    });

    if (success) {
      setPicked([]);
      setSearch("");
      setShowAdd(false);
    }
  };

  return (
    <div
      className="gi"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !adding) {
          onClose?.();
        }
      }}
    >
      <section className="gbox" role="dialog" aria-modal="true">
        <header className="gh">
          <div className="ght">
            <FiUsers />
            <h2>Group Information</h2>
          </div>

          <button
            type="button"
            className="gx"
            onClick={onClose}
            disabled={adding}
            aria-label="Close"
          >
            <FiX />
          </button>
        </header>

        {loading ? (
          <div className="gloading">Loading group details...</div>
        ) : (
          <>
            <div className="gbody">
              <div className="gprofile">
                <div className="gpic">
                  {group?.groupImage ? (
                    <img src={group.groupImage} alt={group.name} />
                  ) : (
                    <FiUsers />
                  )}
                </div>

                <h3>{group?.name || "Group"}</h3>
                <span>
                  {members.length} {members.length === 1 ? "member" : "members"}
                </span>
              </div>

              <div className="gsection">
                <h4>
                  <FiShield />
                  Group Admin
                </h4>

                <div className="gmember admin">
                  <div className="gavatar">
                    {group?.admin?.username?.charAt(0)?.toUpperCase() || "A"}
                  </div>

                  <div className="gminfo">
                    <strong>{group?.admin?.username || "Admin"}</strong>
                    <small>Group administrator</small>
                  </div>

                  <span className="grole">Admin</span>
                </div>
              </div>

              <div className="gsection">
                <div className="gsection-head">
                  <h4>
                    <FiUsers />
                    Members
                  </h4>
                  <span>{members.length}</span>
                </div>

                <div className="gmembers">
                  {members.map((member) => {
                    const id = getId(member);
                    const memberIsAdmin = id === adminId;

                    return (
                      <div className="gmember" key={id}>
                        <div className="gavatar">
                          {member.username?.charAt(0)?.toUpperCase() || "U"}
                        </div>

                        <div className="gminfo">
                          <strong>{member.username || "User"}</strong>
                          <small className={member.isOnline ? "online" : ""}>
                            {member.isOnline ? "Online" : "Offline"}
                          </small>
                        </div>

                        {memberIsAdmin && (
                          <span className="grole">Admin</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {isAdmin && (
                <div className="gadd-area">
                  {!showAdd ? (
                    <button
                      type="button"
                      className="gadd"
                      onClick={() => setShowAdd(true)}
                    >
                      <FiUserPlus />
                      Add Members
                    </button>
                  ) : (
                    <div className="gpanel">
                      <div className="gpanel-head">
                        <strong>Add Members</strong>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAdd(false);
                            setPicked([]);
                            setSearch("");
                          }}
                        >
                          <FiX />
                        </button>
                      </div>

                      <div className="gsearch">
                        <FiSearch />
                        <input
                          type="search"
                          placeholder="Search users..."
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                        />
                      </div>

                      <div className="gusers">
                        {usersLoading ? (
                          <p className="gempty">Loading users...</p>
                        ) : available.length === 0 ? (
                          <p className="gempty">No new users available</p>
                        ) : (
                          available.map((item) => {
                            const id = getId(item);
                            const selected = picked.includes(id);

                            return (
                              <button
                                type="button"
                                className={`guser ${selected ? "selected" : ""}`}
                                key={id}
                                onClick={() => toggleUser(id)}
                              >
                                <span className="gavatar">
                                  {item.username?.charAt(0)?.toUpperCase() || "U"}
                                </span>

                                <span className="gminfo">
                                  <strong>{item.username}</strong>
                                  <small className={item.isOnline ? "online" : ""}>
                                    {item.isOnline ? "Online" : "Offline"}
                                  </small>
                                </span>

                                <span className="gcheck">
                                  {selected && <FiCheck />}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>

                      <div className="gadd-actions">
                        <span>{picked.length} selected</span>

                        <button
                          type="button"
                          className="gsubmit"
                          onClick={submitMembers}
                          disabled={!picked.length || adding}
                        >
                          {adding ? "Adding..." : "Add Selected"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!isAdmin && (
                <p className="gnotice">
                  Only the group admin can add new members.
                </p>
              )}
            </div>

            <footer className="gfoot">
              <button type="button" onClick={onClose}>
                Close
              </button>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}

export default GroupInfoModal;