const express = require("express");
const router = express.Router();
const authCtrl = require("../controllers/authController");
const siswaCtrl = require("../controllers/siswaController");
const petugasCtrl = require("../controllers/petugasController");
const {
  isAuthenticated,
  isSiswa,
  isPetugas,
} = require("../middlewares/authMiddleware");

// --- Auth Routes ---
router.post("/login", authCtrl.login);
router.post("/logout", authCtrl.logout);
router.get("/session", authCtrl.getSession);

// --- Route Khusus Siswa ---
router.get(
  "/siswa/pengajuan",
  isAuthenticated,
  isSiswa,
  siswaCtrl.getPengajuanSaya,
);

// Menangani POST dari form pengajuan (/api/pengajuan atau /api/siswa/pengajuan)
router.post("/pengajuan", isAuthenticated, isSiswa, siswaCtrl.simpanPengajuan);
router.post(
  "/siswa/pengajuan",
  isAuthenticated,
  isSiswa,
  siswaCtrl.simpanPengajuan,
);

// --- Route Khusus Petugas ---
router.get(
  "/petugas/stats",
  isAuthenticated,
  isPetugas,
  petugasCtrl.getDashboardStats,
);
router.get(
  "/petugas/pengajuan",
  isAuthenticated,
  isPetugas,
  petugasCtrl.getAllPengajuan,
);
router.put(
  "/petugas/pengajuan/:id",
  isAuthenticated,
  isPetugas,
  petugasCtrl.updateTindakLanjut,
);
router.get(
  "/petugas/audit",
  isAuthenticated,
  isPetugas,
  petugasCtrl.getAuditLog,
);
router.get(
  "/petugas/ekspor",
  isAuthenticated,
  isPetugas,
  petugasCtrl.eksporCSV,
);

router.delete(
  "/petugas/pengajuan/:id",
  isAuthenticated,
  isPetugas,
  petugasCtrl.deletePengajuan,
);


module.exports = router;
