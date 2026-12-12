const fs = require('fs');
const path = require('path');

// Lokal: backend/uploads
// Railway: menggunakan UPLOAD_DIR dari environment.
const defaultUploadDir = path.resolve(__dirname, '../../uploads');

const uploadRoot = path.resolve(
    process.env.UPLOAD_DIR || defaultUploadDir
);

function getUploadPath(...segments) {
    return path.join(uploadRoot, ...segments);
}

// Pastikan semua folder tersedia.
for (const folder of ['profiles', 'reports', 'staff-proofs']) {
    fs.mkdirSync(getUploadPath(folder), { recursive: true });
}

module.exports = {
    uploadRoot,
    getUploadPath,
};
