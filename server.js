const express = require("express");
const session = require("express-session");
const path = require("path");
const bcrypt = require("bcrypt");
const multer = require("multer");
const fs = require("fs");
const pool = require("./config/db");
require("dotenv").config();
const petugasController = require("./controllers/petugasController");
const apiRoutes = require("./routes/apiRoutes");

const app = express();

// --- 1. SETTING EJS VIEW ENGINE ---
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- 2. SESSION CONFIGURATION ---
app.use(
  session({
    secret: process.env.SESSION_SECRET || "rahasia-default",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 2 }, // 2 jam
  }),
);

// --- 3. KONFIGURASI FOLDER UPLOAD & MULTER ---
const uploadDir = path.join(__dirname, "public/uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});
const upload = multer({ storage: storage });

// --- 4. HANDLE HALAMAN UTAMA & LOGIN ---
app.get("/", (req, res) => {
  res.render("index", { error: null });
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const [rows] = await pool.execute(
      "SELECT * FROM users WHERE username = ?",
      [username],
    );

    if (rows.length === 0) {
      return res.render("index", { error: "Username atau password salah!" });
    }

    const user = rows[0];

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.render("index", { error: "Username atau password salah!" });
    }

    await pool.execute(
      "INSERT INTO audit_log (user_id, aksi, waktu) VALUES (?, 'Login', NOW())",
      [user.id],
    );

    req.session.user = {
      id: user.id,
      nama: user.nama,
      role: user.role,
    };

    if (user.role === "siswa") {
      res.redirect("/siswa");
    } else if (user.role === "petugas") {
      res.redirect("/petugas");
    } else {
      res.redirect("/");
    }
  } catch (err) {
    console.error(err);
    res.render("index", { error: "Terjadi kesalahan pada server." });
  }
});

// --- 5. RUTE HALAMAN SISWA ---
app.get("/siswa", async (req, res) => {
  if (!req.session.user || req.session.user.role !== "siswa")
    return res.redirect("/");

  try {
    const siswaId = req.session.user.id;
    const [rows] = await pool.execute(
      "SELECT * FROM pengajuan WHERE user_id = ? ORDER BY updated_at DESC",
      [siswaId],
    );

    const totalPengajuan = rows.length;
    const statusTerakhir =
      totalPengajuan > 0 ? rows[0].status : "Belum Ada Pengajuan";

    res.render("siswa", {
      user: req.session.user,
      totalPengajuan,
      statusTerakhir,
    });
  } catch (err) {
    console.error("Gagal memuat dashboard siswa:", err);
    res.render("siswa", {
      user: req.session.user,
      totalPengajuan: 0,
      statusTerakhir: "Belum Ditinjau",
    });
  }
});

app.get("/siswa/form", (req, res) => {
  if (!req.session.user || req.session.user.role !== "siswa")
    return res.redirect("/");
  res.render("form", { user: req.session.user });
});

// PROSES KIRIM FORM PENGAJUAN (DENGAN UPLOAD FOTO)
app.post("/siswa/form", upload.single("foto"), async (req, res) => {
  if (!req.session.user || req.session.user.role !== "siswa")
    return res.redirect("/");

  const siswaId = req.session.user.id;
  const {
    alamat,
    status_tinggal,
    kondisi_hunian,
    kondisi_keluarga,
    kendala,
    pesan_siswa,
  } = req.body;
  const foto = req.file ? req.file.filename : null;

  try {
    await pool.execute(
      `INSERT INTO pengajuan (user_id, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala, foto, status, pesan_siswa) 
       VALUES (?, ?, ?, ?, ?, ?, ?, 'belum_ditinjau', ?)`,
      [
        siswaId,
        alamat,
        status_tinggal,
        kondisi_hunian,
        kondisi_keluarga,
        kendala,
        foto,
        pesan_siswa || "",
      ],
    );

    await pool.execute(
      "INSERT INTO audit_log (user_id, aksi, waktu) VALUES (?, 'Kirim Pengajuan Kondisi', NOW())",
      [siswaId],
    );

    res.redirect("/siswa/status");
  } catch (err) {
    console.error("Gagal menyimpan pengajuan:", err);
    res.redirect("/siswa/form");
  }
});

app.get("/siswa/status", async (req, res) => {
  if (!req.session.user || req.session.user.role !== "siswa")
    return res.redirect("/");

  try {
    const siswaId = req.session.user.id;
    const [rows] = await pool.execute(
      "SELECT * FROM pengajuan WHERE user_id = ? ORDER BY updated_at DESC",
      [siswaId],
    );
    res.render("status", { user: req.session.user, pengajuanList: rows });
  } catch (err) {
    console.error("Gagal memuat status siswa:", err);
    res.render("status", { user: req.session.user, pengajuanList: [] });
  }
});

// --- 6. RUTE HALAMAN PETUGAS (DENGAN KEAMANAN & STATISTIK LENGKAP) ---
app.get("/petugas", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/?error=Silakan%20login%20terlebih%20dahulu!");
  }
  if (req.session.user.role !== "petugas") {
    return res.redirect("/?error=Akses%20ditolak!%20Anda%20bukan%20petugas.");
  }

  try {
    const [belumDitinjau] = await pool.execute(
      "SELECT COUNT(*) AS total FROM pengajuan WHERE status = 'belum_ditinjau'",
    );
    const [perluKomunikasi] = await pool.execute(
      "SELECT COUNT(*) AS total FROM pengajuan WHERE status = 'perlu_komunikasi'",
    );
    const [dirujukBk] = await pool.execute(
      "SELECT COUNT(*) AS total FROM pengajuan WHERE status = 'dirujuk_bk'",
    );
    const [selesai] = await pool.execute(
      "SELECT COUNT(*) AS total FROM pengajuan WHERE status = 'selesai'",
    );

    res.render("petugas", {
      user: req.session.user,
      stats: {
        belumDitinjau: belumDitinjau[0].total,
        perluKomunikasi: perluKomunikasi[0].total,
        dirujukBk: dirujukBk[0].total,
        selesai: selesai[0].total,
      },
      countSelesai: selesai[0].total, // Variabel untuk EJS dashboard
    });
  } catch (err) {
    console.error("Gagal memuat statistik petugas:", err);
    res.render("petugas", {
      user: req.session.user,
      stats: { belumDitinjau: 0, perluKomunikasi: 0, dirujukBk: 0, selesai: 0 },
      countSelesai: 0,
    });
  }
});

// Tabel Utama Petugas: Menampilkan Daftar Akun Siswa & Total Pengajuannya
app.get("/petugas/pengajuan", async (req, res) => {
  if (!req.session.user || req.session.user.role !== "petugas") {
    return res.redirect("/");
  }

  try {
    const [rows] = await pool.execute(`
      SELECT 
        u.id, 
        u.nama, 
        u.kelas, 
        u.username,
        COUNT(p.id) AS total_pengajuan
      FROM users u
      LEFT JOIN pengajuan p ON u.id = p.user_id
      WHERE u.role = 'siswa'
      GROUP BY u.id, u.nama, u.kelas, u.username
      ORDER BY u.nama ASC
    `);

    res.render("pengajuan", {
      user: req.session.user,
      siswaList: rows,
    });
  } catch (err) {
    console.error("Gagal memuat daftar siswa:", err);
    res.render("pengajuan", {
      user: req.session.user,
      siswaList: [],
    });
  }
});

// Halaman Detail: Menampilkan Seluruh Pengajuan & Preview Foto Khusus 1 Siswa yang Dipilih
app.get("/petugas/pengajuan/:userId", async (req, res) => {
  if (!req.session.user || req.session.user.role !== "petugas") {
    return res.redirect("/");
  }

  const userId = req.params.userId;

  try {
    const [userRows] = await pool.execute(
      "SELECT id, nama, kelas, username FROM users WHERE id = ? AND role = 'siswa'",
      [userId],
    );

    if (userRows.length === 0) {
      return res.redirect("/petugas/pengajuan");
    }

    const siswa = userRows[0];

    const [pengajuanRows] = await pool.execute(
      "SELECT * FROM pengajuan WHERE user_id = ? ORDER BY updated_at DESC",
      [userId],
    );

    res.render("detail-pengajuan", {
      user: req.session.user,
      siswa: siswa,
      pengajuanList: pengajuanRows,
    });
  } catch (err) {
    console.error("Gagal memuat detail pengajuan siswa:", err);
    res.redirect("/petugas/pengajuan");
  }
});

app.get("/petugas/audit", async (req, res) => {
  if (!req.session.user || req.session.user.role !== "petugas") {
    return res.redirect("/");
  }

  try {
    const [rows] = await pool.execute(`
      SELECT
        a.id,
        a.aksi,
        a.pengajuan_id,
        a.waktu,
        u.nama,
        u.role
      FROM audit_log a
      JOIN users u ON a.user_id = u.id
      ORDER BY a.waktu DESC
      LIMIT 50
    `);

    res.render("audit", {
      user: req.session.user,
      logs: rows,
    });
  } catch (err) {
    console.error("Gagal memuat audit log:", err);
    res.render("audit", {
      user: req.session.user,
      logs: [],
    });
  }
});

// --- 7. HANDLE HALAMAN & PROSES REGISTER ---
app.get("/register", (req, res) => {
  res.render("register", { error: null });
});

app.post("/register", async (req, res) => {
  const { nama, kelas, username, password } = req.body;

  try {
    const [existingUsers] = await pool.execute(
      "SELECT id FROM users WHERE username = ?",
      [username],
    );

    if (existingUsers.length > 0) {
      return res.render("register", {
        error: "Username sudah terdaftar! Gunakan username lain.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await pool.execute(
      "INSERT INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, 'siswa', ?)",
      [nama, username, hashedPassword, kelas],
    );

    const newUserId = result.insertId;

    await pool.execute(
      "INSERT INTO audit_log (user_id, aksi, waktu) VALUES (?, 'Register Akun', NOW())",
      [newUserId],
    );

    req.session.user = {
      id: newUserId,
      nama: nama,
      role: "siswa",
    };

    res.redirect("/siswa");
  } catch (err) {
    console.error("Gagal melakukan registrasi:", err);
    res.render("register", { error: "Terjadi kesalahan saat mendaftar." });
  }
});

// --- 8. STATIC FILES & API ROUTES ---
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", apiRoutes);

// --- 9. RUTE TAMBAHAN PETUGAS (DELETE & CSV) ---
app.delete("/petugas/pengajuan/:id", petugasController.deletePengajuan);
app.get("/api/petugas/ekspor-csv", petugasController.eksporCSV);

// --- 10. LOGOUT ROUTE (DENGAN PENCATATAN AUDIT LOG) ---
app.get("/logout", async (req, res) => {
  try {
    if (req.session && req.session.user) {
      const userId = req.session.user.id;

      // Catat aktivitas logout ke tabel audit_log sebelum sesi dihapus
      await pool.execute(
        "INSERT INTO audit_log (user_id, aksi, waktu) VALUES (?, 'Logout', NOW())",
        [userId],
      );
    }
  } catch (err) {
    console.error("Gagal mencatat audit log logout:", err);
  }

  req.session.destroy((err) => {
    if (err) {
      console.error("Gagal menghapus session:", err);
    }
    res.clearCookie("connect.sid");
    res.redirect("/");
  });
});

// --- 11. JALANKAN SERVER ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`Server berjalan di http://localhost:${PORT}`),
);
