exports.isAuthenticated = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Silakan login terlebih dahulu." });
  }
  next();
};

exports.isSiswa = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "siswa") {
    return res.status(403).json({ message: "Akses ditolak. Khusus siswa." });
  }
  next();
};

exports.isPetugas = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "petugas") {
    return res.status(403).json({ message: "Akses ditolak. Khusus petugas." });
  }
  next();
};
