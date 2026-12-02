const bcrypt = require("bcrypt");
const pool = require("../config/db");

exports.login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res
      .status(400)
      .json({ message: "Username dan password wajib diisi." });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT id, nama, username, password, role, kelas FROM users WHERE username = ?",
      [username],
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Username atau password salah." });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({ message: "Username atau password salah." });
    }

    req.session.user = {
      id: user.id,
      nama: user.nama,
      username: user.username,
      role: user.role,
      kelas: user.kelas,
    };

    await pool.execute("INSERT INTO audit_log (user_id, aksi) VALUES (?, ?)", [
      user.id,
      "login",
    ]);

    res.json({ message: "Login berhasil", role: user.role });
  } catch (error) {
    res.status(500).json({ message: "Terjadi kesalahan server." });
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logout berhasil" });
  });
};

exports.getSession = (req, res) => {
  if (!req.session.user) return res.status(401).json({ loggedIn: false });
  res.json({ loggedIn: true, user: req.session.user });
};
