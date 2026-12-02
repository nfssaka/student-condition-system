const bcrypt = require("bcrypt");
const pool = require("./config/db");

async function seed() {
  try {
    const passSiswa = await bcrypt.hash("siswa123", 10);
    const passPetugas = await bcrypt.hash("petugas123", 10);

    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Nafsaka Aqil Jill Fathoni", "Nafsaka", passSiswa, "siswa", "XI RPL C"],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Fira Dwi Rahmanita", "Fira Dwi", passSiswa, "siswa", "X RPL C"],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Jill", "jill", passPetugas, "petugas", "null"],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Pak Jill (Guru BK)", "petugas1", passPetugas, "petugas", null],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Venno Stevian Irawan", "koko", passSiswa, "siswa", 'XI RPL C'],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Davin Nuzula", "Dapit", passSiswa, "siswa", "XI RPL C"],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Moch. Hilmi Rais", "Atong", passSiswa, "siswa", "XI RPL C"],
    );
    await pool.execute(
      "INSERT IGNORE INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)",
      ["Moch Azzam Rizz", "burnet", passSiswa, "siswa", "XI RPL C"],
    );


    console.log("Seed berhasil! Akun dummy siap digunakan.");
    process.exit();
  } catch (err) {
    console.error("Gagal melakukan seed:", err);
    process.exit(1);
  }
}

seed();
