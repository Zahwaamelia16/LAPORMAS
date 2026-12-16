const pool = require('../config/db');

const MAX_GEOJSON_SIZE = 1500000;
const nominatimCache = new Map();

let nominatimQueue = Promise.resolve();
let lastNominatimRequest = 0;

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

function validateBoundary(boundary) {
  if (boundary == null) {
    return { valid: true, value: null };
  }

  if (
    typeof boundary !== 'object' ||
    Array.isArray(boundary) ||
    !['Polygon', 'MultiPolygon'].includes(boundary.type) ||
    !Array.isArray(boundary.coordinates) ||
    boundary.coordinates.length === 0
  ) {
    return {
      valid: false,
      message: 'Batas wilayah harus berupa GeoJSON Polygon atau MultiPolygon.',
    };
  }

  let serialized;

  try {
    serialized = JSON.stringify(boundary);
  } catch {
    return {
      valid: false,
      message: 'Format GeoJSON tidak valid.',
    };
  }

  if (serialized.length > MAX_GEOJSON_SIZE) {
    return {
      valid: false,
      message: 'Ukuran batas wilayah terlalu besar. Cari ulang batas wilayah dengan geometri yang lebih sederhana.',
    };
  }

  return {
    valid: true,
    value: serialized,
  };
}

// Antrian global pada proses backend: maksimal satu request tiap 1,1 detik.
function requestNominatim(url) {
  const task = nominatimQueue.then(async () => {
    const elapsed = Date.now() - lastNominatimRequest;
    const wait = Math.max(0, 1100 - elapsed);

    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }

    lastNominatimRequest = Date.now();

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'LAPORMAS/1.0 (+https://lapormasofficial.vercel.app/)',
        'Accept-Language': 'id,en',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Layanan pencarian lokasi merespons ${response.status}.`);
    }

    return response.json();
  });

  nominatimQueue = task.catch(() => {});
  return task;
}

// ==========================================
// PENCARIAN LOKASI DAN BATAS WILAYAH
// ==========================================

exports.searchAreaLocation = async (req, res) => {
  const query = typeof req.query.q === 'string'
    ? req.query.q.trim()
    : '';

  if (query.length < 5 || query.length > 300) {
    return res.status(400).json({
      message: 'Kata pencarian harus berisi 5 sampai 300 karakter.',
    });
  }

  const cacheKey = query.toLowerCase();
  const cached = nominatimCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return res.json({
      message: 'Hasil pencarian lokasi berhasil dimuat.',
      results: cached.results,
      cached: true,
    });
  }

  try {
    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      polygon_geojson: '1',
      polygon_threshold: '0.0001',
      addressdetails: '1',
      limit: '5',
      countrycodes: 'id',
    });

    const url = `https://nominatim.openstreetmap.org/search?${params}`;
    const data = await requestNominatim(url);

    const results = (Array.isArray(data) ? data : []).map((item) => ({
      place_id: item.place_id,
      display_name: item.display_name,
      lat: item.lat,
      lon: item.lon,
      type: item.type,
      category: item.category,
      geojson: item.geojson || null,
    }));

    nominatimCache.set(cacheKey, {
      results,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    if (nominatimCache.size > 50) {
      const oldestKey = nominatimCache.keys().next().value;
      nominatimCache.delete(oldestKey);
    }

    return res.json({
      message: 'Hasil pencarian lokasi berhasil dimuat.',
      results,
      cached: false,
    });
  } catch (error) {
    console.error('Gagal mencari batas wilayah:', error.message);

    return res.status(502).json({
      message: 'Layanan peta belum dapat dihubungi. Silakan coba kembali.',
    });
  }
};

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
        (a.boundary_geojson IS NOT NULL) AS has_boundary,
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

exports.getAreaById = async (req, res) => {
  const id = getId(req, res);
  if (!id) return;

  try {
    const result = await pool.query(
      `SELECT
         area_id,
         village_name,
         district_name,
         regency_name,
         boundary_geojson,
         (boundary_geojson IS NOT NULL) AS has_boundary
       FROM areas
       WHERE area_id = $1`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Wilayah tidak ditemukan.',
      });
    }

    return res.json({
      message: 'Detail wilayah berhasil dimuat.',
      area: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(res, error, 'detail wilayah');
  }
};

exports.createArea = async (req, res) => {
  const {
    village_name,
    district_name,
    regency_name,
    boundary_geojson,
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

  const boundary = validateBoundary(boundary_geojson);
  if (!boundary.valid) {
    return res.status(400).json({ message: boundary.message });
  }

  try {
    const result = await pool.query(
      `INSERT INTO areas (
         village_name,
         district_name,
         regency_name,
         boundary_geojson
       )
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING
         area_id,
         village_name,
         district_name,
         regency_name,
         (boundary_geojson IS NOT NULL) AS has_boundary`,
      [village, district, regency, boundary.value]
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

  const boundaryProvided = Object.prototype.hasOwnProperty.call(
    req.body || {},
    'boundary_geojson'
  );

  let boundaryValue = null;

  if (boundaryProvided) {
    const boundary = validateBoundary(req.body.boundary_geojson);

    if (!boundary.valid) {
      return res.status(400).json({ message: boundary.message });
    }

    boundaryValue = boundary.value;
  }

  try {
    const result = await pool.query(
      `UPDATE areas
       SET village_name = $1,
           district_name = $2,
           regency_name = $3,
           boundary_geojson = CASE
             WHEN $5::boolean THEN $4::jsonb
             ELSE boundary_geojson
           END
       WHERE area_id = $6
       RETURNING
         area_id,
         village_name,
         district_name,
         regency_name,
         (boundary_geojson IS NOT NULL) AS has_boundary`,
      [
        village,
        district,
        regency,
        boundaryValue,
        boundaryProvided,
        id,
      ]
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
