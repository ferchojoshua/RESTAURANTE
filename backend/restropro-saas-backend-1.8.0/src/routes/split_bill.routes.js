const express = require("express");
const {
  isLoggedIn,
  isAuthenticated,
  authorize,
} = require("../middlewares/auth.middleware");
const { SCOPES } = require("../config/user.config");
const {
  getOrderItemsForSplit,
  createSplitBill,
  paySplitBill,
  deleteSplitBill,
} = require("../controllers/split_bill.controller");

const router = express.Router();

// @desc: Get order items eligible for splitting
// @route: POST /api/v1/split-bill/order-items
router.post(
  "/order-items",
  isLoggedIn,
  isAuthenticated,
  authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT, SCOPES.ADMIN]),
  getOrderItemsForSplit
);

// @desc: Create a new split bill from an existing order
// @route: POST /api/v1/split-bill/create
router.post(
  "/create",
  isLoggedIn,
  isAuthenticated,
  authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT, SCOPES.ADMIN]),
  createSplitBill
);

// @desc: Pay a specific split bill
// @route: POST /api/v1/split-bill/pay
router.post(
  "/pay",
  isLoggedIn,
  isAuthenticated,
  authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT, SCOPES.ADMIN]),
  paySplitBill
);

// @desc: Delete a split bill
// @route: DELETE /api/v1/split-bill/:id
router.delete(
  "/:id",
  isLoggedIn,
  isAuthenticated,
  authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT, SCOPES.ADMIN]),
  deleteSplitBill
);

module.exports = router;
