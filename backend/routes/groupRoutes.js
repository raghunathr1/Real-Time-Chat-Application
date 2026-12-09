const express = require("express");

const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createGroup,
  getMyGroups,
  getGroupDetails,
  addGroupMembers,
} = require("../controllers/groupController");

router.use(protect);

router.post("/", createGroup);

router.get("/", getMyGroups);

router.get("/:groupId", getGroupDetails);

router.post("/:groupId/members", addGroupMembers);

module.exports = router;
