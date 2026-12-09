const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);

// Get logged-in user
router.get("/me", protect, (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      _id: req.user._id,
      username: req.user.username,
      isOnline: req.user.isOnline,
      lastseen: req.user.lastseen,
    },
  });
});

module.exports = router;
