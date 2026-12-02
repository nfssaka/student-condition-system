const pool = require("../config/db");

exports.getDashboardStats = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT status, COUNT(*) as jumlah FROM pengajuan GROUP BY status",
    );
    res.json({ stats: rows });
  } catch (error) {
    console.error("Gagal memuat statistik:", error);
    res.status(500).json({ message: "Gagal memuat statistik." });
  }
};

exports.getAllPengajuan = async (req, res) => {
  try {
    const [rows] = await pool.execute(`
            SELECT p.*, u.nama, u.kelas 
            FROM pengajuan p 
            JOIN users u ON p.user_id = u.id 
            ORDER BY p.updated_at DESC
        `);
    res.json({ data: rows });
  } catch (error) {
    console.error("Gagal memuat daftar pengajuan:", error);
    res.status(500).json({ message: "Gagal memuat daftar pengajuan." });
  }
};

exports.updateTindakLanjut = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, catatan_internal } = req.body;
    const petugasId = req.session.user.id;

    // Update status pengajuan di database
    await pool.execute(
      "UPDATE pengajuan SET status = ?, catatan_internal = ?, updated_at = NOW() WHERE id = ?",
      [status, catatan_internal || "", id],
    );

    // Catat ke audit log (teks aksi diringkas agar tidak melebihi batas kolom database)
    await pool.execute(
      "INSERT INTO audit_log (user_id, aksi, pengajuan_id, waktu) VALUES (?, ?, ?, NOW())",
      [petugasId, `Update status ID ${id}: ${status}`, id],
    );

    res.json({ success: true, message: "Status berhasil diperbarui" });
  } catch (err) {
    console.error("Gagal memperbarui status:", err);
    res
      .status(500)
      .json({ success: false, message: "Gagal memperbarui status" });
  }
};

exports.getAuditLog = async (req, res) => {
  try {
    const [rows] = await pool.execute(`
            SELECT a.id, u.nama, u.role, a.aksi, a.pengajuan_id, a.waktu 
            FROM audit_log a 
            JOIN users u ON a.user_id = u.id 
            ORDER BY a.waktu DESC LIMIT 50
        `);
    res.json({ logs: rows });
  } catch (error) {
    console.error("Gagal memuat audit log:", error);
    res.status(500).json({ message: "Gagal memuat audit log." });
  }
};

exports.eksporCSV = async (req, res) => {
  const petugasId = req.session.user.id;
  try {
    // Ambil data lengkap pengajuan beserta nama siswa, kelas, dan status
    const [rows] = await pool.execute(`
      SELECT p.id, u.nama, u.kelas, p.alamat, p.status_tinggal, p.kondisi_hunian, p.kondisi_keluarga, p.kendala, p.status, p.updated_at
      FROM pengajuan p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.updated_at DESC
    `);

    await pool.execute("INSERT INTO audit_log (user_id, aksi) VALUES (?, ?)", [
      petugasId,
      "ekspor data laporan lengkap",
    ]);

    // Header Kolom CSV yang lebih lengkap
    let csv =
      "ID Pengajuan,Nama Siswa,Kelas,Alamat,Status Tinggal,Kondisi Hunian,Kondisi Keluarga,Kendala,Status,Waktu Update\n";

    // Masukkan data baris demi baris
    rows.forEach((r) => {
      // Menggunakan tanda kutip ganda untuk menghindari error jika ada koma di dalam teks alamat/kendala
      csv += `${r.id},"${r.nama}","${r.kelas || "-"}","${r.alamat}","${r.status_tinggal}","${r.kondisi_hunian}","${r.kondisi_keluarga}","${r.kendala || "-"}","${r.status}","${r.updated_at}"\n`;
    });

    res.header("Content-Type", "text/csv");
    res.attachment("laporan_detail_dukungan_siswa.csv");
    res.send(csv);
  } catch (error) {
    console.error("Gagal mengekspor laporan:", error);
    res.status(500).json({ message: "Gagal mengekspor laporan." });
  }
};

exports.deletePengajuan = async (req, res) => {
  const { id } = req.params;
  const petugasId = req.session.user.id;

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // Periksa apakah pengajuan tersedia
    const [rows] = await conn.execute("SELECT id FROM pengajuan WHERE id = ?", [
      id,
    ]);

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Data pengajuan tidak ditemukan.",
      });
    }

    // Catat aktivitas penghapusan
    await conn.execute(
      `INSERT INTO audit_log
       (user_id, aksi, pengajuan_id)
       VALUES (?, 'hapus', ?)`,
      [petugasId, id],
    );

    // Hapus data pengajuan
    await conn.execute("DELETE FROM pengajuan WHERE id = ?", [id]);

    await conn.commit();

    res.json({
      message: "Pengajuan berhasil dihapus.",
    });
  } catch (error) {
    await conn.rollback();

    console.error("Gagal menghapus pengajuan:", error);

    res.status(500).json({
      message: "Gagal menghapus pengajuan.",
    });
  } finally {
    conn.release();
  }
};

exports.logout = async (req, res) => {
  try {
    if (req.session && req.session.user) {
      const petugasId = req.session.user.id;

      // Catat aktivitas logout ke audit_log sebelum sesi dihapus
      await pool.execute(
        "INSERT INTO audit_log (user_id, aksi, pengajuan_id, waktu) VALUES (?, 'Logout', NULL, NOW())",
        [petugasId],
      );
    }

    // Hancurkan sesi login
    req.session.destroy((err) => {
      if (err) {
        console.error("Gagal menghancurkan sesi:", err);
        return res.status(500).json({ message: "Gagal logout." });
      }
      res.redirect("/login");
    });
  } catch (error) {
    console.error("Gagal mencatat audit log logout:", error);
    res.redirect("/login");
  }
};