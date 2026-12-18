
const express = require('express');

const adminController = require('../controllers/adminController');
const adminUserController = require('../controllers/adminUserController');
const adminMasterController = require('../controllers/adminMasterController');

const {
    requireAuth,
    requireRole,
} = require('../middleware/auth');

const router = express.Router();

// Semua endpoint di file ini hanya untuk administrator
router.use(requireAuth, requireRole('admin'));

// Statistik dashboard
router.get('/summary', adminController.getSummary);
router.get('/report-trends', adminController.getReportTrends);

// Manajemen laporan
router.get('/reports', adminController.getReports);

// Manajemen pengguna
router.get('/users', adminUserController.getUsers);
router.patch('/users/:id', adminUserController.updateUser);
router.patch('/users/:id/status', adminUserController.setUserStatus);


// Data master: pencarian peta, wilayah dan kategori laporan
router.get('/master/geocode', adminMasterController.searchAreaLocation);
router.get('/master/areas/:id', adminMasterController.getAreaById);
// Data master: wilayah dan kategori laporan
router.get('/master/areas', adminMasterController.getAreas);
router.post('/master/areas', adminMasterController.createArea);
router.patch('/master/areas/:id', adminMasterController.updateArea);
router.delete('/master/areas/:id', adminMasterController.deleteArea);

router.get('/master/categories', adminMasterController.getCategories);
router.post('/master/categories', adminMasterController.createCategory);
router.patch('/master/categories/:id', adminMasterController.updateCategory);
router.delete('/master/categories/:id', adminMasterController.deleteCategory);

// Data master: unit penanggung jawab laporan
router.get('/master/units', adminMasterController.getUnits);
router.post('/master/units', adminMasterController.createUnit);
router.patch('/master/units/:id', adminMasterController.updateUnit);
router.delete('/master/units/:id', adminMasterController.deleteUnit);


// Verifikasi pengelola
router.get('/staff-requests', adminController.getStaffRequests);

router.patch(
    '/staff-requests/:id',
    adminController.decideStaffRequest
);

module.exports = router;

