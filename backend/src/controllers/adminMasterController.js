const pool = require('../config/db');

function getId(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({ message: 'ID data tidak valid.' });
    return null;
  }

  return id;
}

function handleDatabaseError(res, error, label) {
  console.error(`Gagal mengelola ${label}:`, error);

  if (error.code === '23505') {
    return res.status(409).json({
      message: `${label} tersebut sudah terdaftar.`,
    });
  }

  if (error.code === '23503') {
    return res.status(409).json({
      message: `${label} tidak bisa dihapus karena masih digunakan oleh data lain.`,
    });
  }

  return res.status(500).json({
    message: `Terjadi kesalahan saat mengelola ${label}.`,
  });
}

// ==========================================
// MANAJEMEN WILAYAH
// ==========================================

exports.getAreas = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        a.area_id,
        a.village_name,
        a.district_name,
        a.regency_name,
        (SELECT COUNT(*) FROM reports r
          WHERE r.area_id = a.area_id)::int AS report_count,
        (SELECT COUNT(*) FROM user_profiles p
          WHERE p.area_id = a.area_id)::int AS user_count,
        (SELECT COUNT(*) FROM responsible_units u
          WHERE u.area_id = a.area_id)::int AS unit_count
      FROM areas a
      ORDER BY a.regency_name, a.district_name, a.village_name
    `);

    return res.json({
      message: 'Data wilayah berhasil dimuat.',
      areas: result.rows,
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'data wilayah');
  }
};

exports.createArea = async (req, res) => {
  const {
    village_name,
    district_name,
    regency_name,
  } = req.body || {};

  const village = typeof village_name === 'string' ? village_name.trim() : '';
  const district = typeof district_name === 'string' ? district_name.trim() : '';
  const regency = typeof regency_name === 'string' ? regency_name.trim() : '';

  if (!village || !district || !regency) {
    return res.status(400).json({
      message: 'Kelurahan/desa, kecamatan, dan kabupaten/kota wajib diisi.',
    });
  }

  if (village.length > 150 || district.length > 150 || regency.length > 150) {
    return res.status(400).json({
      message: 'Nama setiap bagian wilayah maksimal 150 karakter.',
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO areas (village_name, district_name, regency_name)
       VALUES ($1, $2, $3)
       RETURNING area_id, village_name, district_name, regency_name`,
      [village, district, regency]
    );

    return res.status(201).json({
      message: 'Wilayah berhasil ditambahkan.',
      area: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'wilayah');
  }
};

exports.updateArea = async (req, res) => {
  const id = getId(req, res);
  if (!id) return;

  const {
    village_name,
    district_name,
    regency_name,
  } = req.body || {};

  const village = typeof village_name === 'string' ? village_name.trim() : '';
  const district = typeof district_name === 'string' ? district_name.trim() : '';
  const regency = typeof regency_name === 'string' ? regency_name.trim() : '';

  if (!village || !district || !regency) {
    return res.status(400).json({
      message: 'Kelurahan/desa, kecamatan, dan kabupaten/kota wajib diisi.',
    });
  }

  if (village.length > 150 || district.length > 150 || regency.length > 150) {
    return res.status(400).json({
      message: 'Nama setiap bagian wilayah maksimal 150 karakter.',
    });
  }

  try {
    const result = await pool.query(
      `UPDATE areas
       SET village_name = $1,
           district_name = $2,
           regency_name = $3
       WHERE area_id = $4
       RETURNING area_id, village_name, district_name, regency_name`,
      [village, district, regency, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Wilayah tidak ditemukan.',
      });
    }

    return res.json({
      message: 'Wilayah berhasil diperbarui.',
      area: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'wilayah');
  }
};

exports.deleteArea = async (req, res) => {
  const id = getId(req, res);
  if (!id) return;

  try {
    const result = await pool.query(
      'DELETE FROM areas WHERE area_id = $1 RETURNING area_id',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Wilayah tidak ditemukan.',
      });
    }

    return res.json({
      message: 'Wilayah berhasil dihapus.',
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'wilayah');
  }
};

// ==========================================
// MANAJEMEN KATEGORI LAPORAN
// ==========================================

exports.getCategories = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        c.category_id,
        c.category_name,
        c.description,
        (SELECT COUNT(*) FROM reports r
          WHERE r.category_id = c.category_id)::int AS report_count
      FROM report_categories c
      ORDER BY c.category_id
    `);

    return res.json({
      message: 'Data kategori berhasil dimuat.',
      categories: result.rows,
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'data kategori');
  }
};

exports.createCategory = async (req, res) => {
  const { category_name, description } = req.body || {};
  const name = typeof category_name === 'string' ? category_name.trim() : '';
  const detail = typeof description === 'string' ? description.trim() : '';

  if (!name) {
    return res.status(400).json({
      message: 'Nama kategori wajib diisi.',
    });
  }

  if (name.length > 120) {
    return res.status(400).json({
      message: 'Nama kategori maksimal 120 karakter.',
    });
  }

  if (description != null && typeof description !== 'string') {
    return res.status(400).json({
      message: 'Deskripsi kategori tidak valid.',
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO report_categories (category_name, description)
       VALUES ($1, $2)
       RETURNING category_id, category_name, description`,
      [name, detail || null]
    );

    return res.status(201).json({
      message: 'Kategori berhasil ditambahkan.',
      category: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'kategori');
  }
};

exports.updateCategory = async (req, res) => {
  const id = getId(req, res);
  if (!id) return;

  const { category_name, description } = req.body || {};
  const name = typeof category_name === 'string' ? category_name.trim() : '';
  const detail = typeof description === 'string' ? description.trim() : '';

  if (!name) {
    return res.status(400).json({
      message: 'Nama kategori wajib diisi.',
    });
  }

  if (name.length > 120) {
    return res.status(400).json({
      message: 'Nama kategori maksimal 120 karakter.',
    });
  }

  if (description != null && typeof description !== 'string') {
    return res.status(400).json({
      message: 'Deskripsi kategori tidak valid.',
    });
  }

  try {
    const result = await pool.query(
      `UPDATE report_categories
       SET category_name = $1,
           description = $2
       WHERE category_id = $3
       RETURNING category_id, category_name, description`,
      [name, detail || null, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Kategori tidak ditemukan.',
      });
    }

    return res.json({
      message: 'Kategori berhasil diperbarui.',
      category: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'kategori');
  }
};

exports.deleteCategory = async (req, res) => {
  const id = getId(req, res);
  if (!id) return;

  try {
    const result = await pool.query(
      'DELETE FROM report_categories WHERE category_id = $1 RETURNING category_id',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Kategori tidak ditemukan.',
      });
    }

    return res.json({
      message: 'Kategori berhasil dihapus.',
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'kategori');
  }
};
