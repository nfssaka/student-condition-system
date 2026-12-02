const pool = require("../config/db");

exports.getPengajuanSaya = async (req, res) => {
  const userId = req.session.user.id;
  try {
    // Hanya mengambil kolom yang boleh dilihat siswa (tanpa catatan_internal)
    const [rows] = await pool.execute(
      "SELECT id, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala, status, pesan_siswa, updated_at FROM pengajuan WHERE user_id = ?",
      [userId],
    );

    if (rows.length > 0) {
      await pool.execute(
        "INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)",
        [userId, "lihat", rows[0].id],
      );
    }

    res.json({ data: rows[0] || null });
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil data." });
  }
};

exports.simpanPengajuan = async (req, res) => {
  const userId = req.session.user.id;
  const {
    alamat,
    status_tinggal,
    kondisi_hunian,
    kondisi_keluarga,
    kendala,
    pesan_siswa,
  } = req.body;
  // Validasi di sisi server
  if (!alamat || !status_tinggal || !kondisi_hunian || !kondisi_keluarga) {
    return res
      .status(400)
      .json({ message: "Mohon lengkapi semua kolom wajib." });
  }

  try {
    const [existing] = await pool.execute(
      "SELECT id FROM pengajuan WHERE user_id = ?",
      [userId],
    );

    if (existing.length > 0) {
      await pool.execute(
        `UPDATE pengajuan
   SET alamat = ?, status_tinggal = ?,
       kondisi_hunian = ?, kondisi_keluarga = ?,
       kendala = ?, pesan_siswa = ?
   WHERE user_id = ?`,
        [
          alamat,
          status_tinggal,
          kondisi_hunian,
          kondisi_keluarga,
          kendala || null,
          pesan_siswa || null,
          userId,
        ],
      );
      await pool.execute(
        "INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)",
        [userId, "ubah", existing[0].id],
      );
      return res.redirect("/siswa/status");
    } else {
      const [result] = await pool.execute(
        `INSERT INTO pengajuan
   (user_id, alamat, status_tinggal, kondisi_hunian,
    kondisi_keluarga, kendala, pesan_siswa)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          alamat,
          status_tinggal,
          kondisi_hunian,
          kondisi_keluarga,
          kendala || null,
          pesan_siswa || null,
        ],
      );
      await pool.execute(
        "INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)",
        [userId, "ubah", result.insertId],
      );
      return res.redirect("/siswa/status");
    }
  } catch (error) {
    res.status(500).json({ message: "Gagal menyimpan data." });
  }
};
