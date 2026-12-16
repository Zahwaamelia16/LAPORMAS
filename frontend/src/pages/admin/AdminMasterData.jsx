import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  MapPin,
  Tag,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Users,
  ClipboardList,
  Building2,
} from 'lucide-react';

import {
  MapContainer,
  TileLayer,
  GeoJSON,
  Marker,
  Popup,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';

import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';

import { api } from '../../api';
import AdminLayout from '../../layouts/AdminLayout';
import AdminActionModal from '../../components/AdminActionModal';
import '../../styles/adminMasterData.css';

const emptyArea = {
  village_name: '',
  district_name: '',
  regency_name: '',
};

const emptyCategory = {
  category_name: '',
  description: '',
};

const numberFormat = new Intl.NumberFormat('id-ID');

const DEFAULT_MAP_CENTER = [-7.2575, 112.7521];

const areaMarkerIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function AreaMapViewport({ boundary, position }) {
  const map = useMap();

  useEffect(() => {
    if (boundary) {
      try {
        const layer = L.geoJSON(boundary);
        const bounds = layer.getBounds();

        if (bounds.isValid()) {
          map.fitBounds(bounds.pad(0.12), {
            maxZoom: 15,
            animate: true,
          });
          return;
        }
      } catch (error) {
        console.error('Batas wilayah tidak dapat ditampilkan:', error);
      }
    }

    if (position) {
      map.flyTo(
        [position.latitude, position.longitude],
        15,
        { duration: 0.6 }
      );
      return;
    }

    map.setView(DEFAULT_MAP_CENTER, 12);
  }, [map, boundary, position]);

  return null;
}



export default function AdminMasterDataPage() {
  const [activeTab, setActiveTab] = useState('areas');
  const [areas, setAreas] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(emptyArea);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [mapPosition, setMapPosition] = useState(null);
  const [boundaryGeoJSON, setBoundaryGeoJSON] = useState(null);
  const [boundaryEdited, setBoundaryEdited] = useState(false);
  const [mapSearchLoading, setMapSearchLoading] = useState(false);
  const [mapSearchResults, setMapSearchResults] = useState([]);
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState(null);


  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      setError('');

      try {
        const [areaData, categoryData] = await Promise.all([
          api('/admin/master/areas'),
          api('/admin/master/categories'),
        ]);

        if (!cancelled) {
          setAreas(Array.isArray(areaData.areas) ? areaData.areas : []);
          setCategories(
            Array.isArray(categoryData.categories)
              ? categoryData.categories
              : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Gagal memuat data master.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function showToast(type, message) {
    setToast({ type, message });
  }

  const isAreaTab = activeTab === 'areas';

  const filteredAreas = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return areas.filter((area) =>
      [
        area.village_name,
        area.district_name,
        area.regency_name,
      ].some((value) =>
        String(value || '').toLowerCase().includes(keyword)
      )
    );
  }, [areas, search]);

  const filteredCategories = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return categories.filter((category) =>
      [category.category_name, category.description].some((value) =>
        String(value || '').toLowerCase().includes(keyword)
      )
    );
  }, [categories, search]);

  const currentData = isAreaTab ? filteredAreas : filteredCategories;

  function openCreate() {
    setMapPosition(null);
    setBoundaryGeoJSON(null);
    setBoundaryEdited(false);
    setMapSearchResults([]);
    setSelectedMapPlaceId(null);

    setForm(isAreaTab ? { ...emptyArea } : { ...emptyCategory });
    setEditor({
      type: activeTab,
      mode: 'create',
    });
  }

  async function openEdit(item) {
    setMapPosition(null);
    setBoundaryGeoJSON(null);
    setBoundaryEdited(false);
    setMapSearchResults([]);
    setSelectedMapPlaceId(null);

    if (isAreaTab) {
      setForm({
        village_name: item.village_name || '',
        district_name: item.district_name || '',
        regency_name: item.regency_name || '',
      });

      setEditor({
        type: 'areas',
        mode: 'edit',
        id: item.area_id,
      });

      try {
        const detail = await api(`/admin/master/areas/${item.area_id}`);
        setBoundaryGeoJSON(detail.area?.boundary_geojson || null);
      } catch (err) {
        showToast('error', err.message || 'Gagal memuat batas wilayah.');
      }
    } else {
      setForm({
        category_name: item.category_name || '',
        description: item.description || '',
      });

      setEditor({
        type: 'categories',
        mode: 'edit',
        id: item.category_id,
      });
    }
  }

  async function handleMapSearch() {
    const parts = [
      form.village_name,
      form.district_name,
      form.regency_name,
    ].map((value) => String(value || '').trim());

    if (parts.some((value) => !value)) {
      showToast(
        'error',
        'Isi kelurahan/desa, kecamatan, dan kabupaten/kota terlebih dahulu.'
      );
      return;
    }

    const query = [...parts, 'Indonesia'].join(', ');

    setMapSearchLoading(true);
    setMapSearchResults([]);
    setSelectedMapPlaceId(null);

    try {
      const result = await api(
        `/admin/master/geocode?q=${encodeURIComponent(query)}`
      );

      const results = Array.isArray(result.results) ? result.results : [];
      setMapSearchResults(results);

      if (results.length === 0) {
        showToast(
          'error',
          'Lokasi tidak ditemukan. Coba periksa kembali nama wilayah.'
        );
      }
    } catch (err) {
      showToast(
        'error',
        err.message || 'Gagal mencari lokasi pada peta.'
      );
    } finally {
      setMapSearchLoading(false);
    }
  }

  function selectMapResult(result) {
    const latitude = Number(result.lat);
    const longitude = Number(result.lon);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      showToast('error', 'Koordinat hasil pencarian tidak valid.');
      return;
    }

    setMapPosition({ latitude, longitude });
    setSelectedMapPlaceId(String(result.place_id));

    const isPolygon = [
      'Polygon',
      'MultiPolygon',
    ].includes(result.geojson?.type);

    if (isPolygon) {
      setBoundaryGeoJSON(result.geojson);
      setBoundaryEdited(true);
      showToast(
        'success',
        'Batas wilayah berhasil dipilih. Batas ini akan disimpan bersama data wilayah.'
      );
    } else {
      showToast(
        'error',
        'Lokasi ditemukan, tetapi hasil ini hanya berupa titik atau garis, bukan batas wilayah. Batas yang lama tidak diubah.'
      );
    }
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!editor || saving) return;

    const isArea = editor.type === 'areas';
    const endpoint = isArea
      ? '/admin/master/areas'
      : '/admin/master/categories';

    const payload = isArea
      ? {
          village_name: form.village_name,
          district_name: form.district_name,
          regency_name: form.regency_name,
          ...(editor.mode === 'create' || boundaryEdited
            ? { boundary_geojson: boundaryGeoJSON }
            : {}),
        }
      : {
          category_name: form.category_name,
          description: form.description,
        };

    const isEdit = editor.mode === 'edit';

    setSaving(true);

    try {
      const result = await api(
        isEdit ? `${endpoint}/${editor.id}` : endpoint,
        {
          method: isEdit ? 'PATCH' : 'POST',
          body: payload,
        }
      );

      setEditor(null);
      showToast('success', result.message || 'Data berhasil disimpan.');
      setReloadKey((value) => value + 1);
    } catch (err) {
      showToast('error', err.message || 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  }

  function openDelete(item) {
    const isArea = activeTab === 'areas';

    const usageCount = isArea
      ? Number(item.report_count || 0) +
        Number(item.user_count || 0) +
        Number(item.unit_count || 0)
      : Number(item.report_count || 0);

    setDeleteTarget({
      type: activeTab,
      id: isArea ? item.area_id : item.category_id,
      title: isArea
        ? `${item.village_name}, ${item.district_name}`
        : item.category_name,
      usageCount,
      description: isArea
        ? 'Wilayah ini masih dapat terhubung dengan laporan, pengguna, atau unit pengelola.'
        : 'Kategori ini masih dapat terhubung dengan laporan.',
    });
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return;

    const endpoint = deleteTarget.type === 'areas'
      ? '/admin/master/areas'
      : '/admin/master/categories';

    setDeleting(true);

    try {
      const result = await api(`${endpoint}/${deleteTarget.id}`, {
        method: 'DELETE',
      });

      setDeleteTarget(null);
      showToast('success', result.message || 'Data berhasil dihapus.');
      setReloadKey((value) => value + 1);
    } catch (err) {
      setDeleteTarget(null);
      showToast('error', err.message || 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminLayout
      title="Data Master"
      subtitle="Kelola referensi wilayah dan kategori yang digunakan dalam laporan LAPORMAS."
    >
      {error && (
        <div className="notice error" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            Coba lagi
          </button>
        </div>
      )}

      {toast && (
        <div
          className={`admin-master-toast ${
            toast.type === 'error' ? 'is-error' : 'is-success'
          }`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          {toast.type === 'error'
            ? <AlertTriangle size={19} />
            : <CheckCircle2 size={19} />}

          <span>{toast.message}</span>

          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToast(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="admin-master-overview">
        <div className="admin-master-overview-card">
          <span className="admin-master-overview-icon">
            <MapPin size={20} />
          </span>
          <div>
            <small>Total wilayah</small>
            <strong>{numberFormat.format(areas.length)}</strong>
          </div>
        </div>

        <div className="admin-master-overview-card">
          <span className="admin-master-overview-icon">
            <Tag size={20} />
          </span>
          <div>
            <small>Total kategori</small>
            <strong>{numberFormat.format(categories.length)}</strong>
          </div>
        </div>

        <div className="admin-master-overview-card">
          <span className="admin-master-overview-icon">
            <Database size={20} />
          </span>
          <div>
            <small>Jenis data master</small>
            <strong>2 jenis</strong>
          </div>
        </div>
      </div>

      <section className="admin-master-panel">
        <div className="admin-master-heading">
          <div>
            <h2>Pengelolaan Data Master</h2>
            <p>
              Tambahkan atau perbarui referensi untuk formulir dan filter laporan.
            </p>
          </div>

          <button
            type="button"
            className="admin-master-add-btn"
            onClick={openCreate}
          >
            <Plus size={17} />
            {isAreaTab ? 'Tambah wilayah' : 'Tambah kategori'}
          </button>
        </div>

        <div className="admin-master-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={isAreaTab}
            className={isAreaTab ? 'active' : ''}
            onClick={() => {
              setActiveTab('areas');
              setSearch('');
              setToast(null);
            }}
          >
            <MapPin size={16} />
            Wilayah
            <span>{numberFormat.format(areas.length)}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={!isAreaTab}
            className={!isAreaTab ? 'active' : ''}
            onClick={() => {
              setActiveTab('categories');
              setSearch('');
              setToast(null);
            }}
          >
            <Tag size={16} />
            Kategori laporan
            <span>{numberFormat.format(categories.length)}</span>
          </button>
        </div>

        <div className="admin-master-toolbar">
          <div className="admin-master-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={isAreaTab
                ? 'Cari kelurahan, kecamatan, kabupaten/kota...'
                : 'Cari nama atau deskripsi kategori...'}
              aria-label="Cari data master"
            />
          </div>

          <span className="admin-master-total">
            {numberFormat.format(currentData.length)} data ditemukan
          </span>
        </div>

        {loading ? (
          <div className="admin-master-empty">Memuat data master...</div>
        ) : currentData.length === 0 ? (
          <div className="admin-master-empty">
            <Database size={28} />
            <strong>Data tidak ditemukan</strong>
            <span>
              {search
                ? 'Coba gunakan kata kunci lain.'
                : 'Belum ada data pada bagian ini.'}
            </span>
          </div>
        ) : isAreaTab ? (
          <div className="admin-master-table-wrap">
            <table className="admin-master-table">
              <thead>
                <tr>
                  <th>Kelurahan / Desa</th>
                  <th>Kecamatan</th>
                  <th>Kabupaten / Kota</th>
                  <th>Laporan</th>
                  <th>Pengguna</th>
                  <th>Unit pengelola</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredAreas.map((area) => {
                  const used =
                    Number(area.report_count || 0) > 0 ||
                    Number(area.user_count || 0) > 0 ||
                    Number(area.unit_count || 0) > 0;

                  return (
                    <tr key={area.area_id}>
                      <td><b>{area.village_name}</b></td>
                      <td>{area.district_name}</td>
                      <td>{area.regency_name}</td>
                      <td>
                        <span className="admin-master-count">
                          <ClipboardList size={13} />
                          {numberFormat.format(Number(area.report_count || 0))}
                        </span>
                      </td>
                      <td>
                        <span className="admin-master-count">
                          <Users size={13} />
                          {numberFormat.format(Number(area.user_count || 0))}
                        </span>
                      </td>
                      <td>
                        <span className="admin-master-count">
                          <Building2 size={13} />
                          {numberFormat.format(Number(area.unit_count || 0))}
                        </span>
                      </td>
                      <td>
                        <div className="admin-master-actions">
                          <button
                            type="button"
                            className="edit"
                            onClick={() => openEdit(area)}
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="delete"
                            onClick={() => openDelete(area)}
                            disabled={used}
                            title={used
                              ? 'Wilayah masih digunakan'
                              : 'Hapus wilayah'}
                          >
                            <Trash2 size={14} />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-master-table-wrap">
            <table className="admin-master-table">
              <thead>
                <tr>
                  <th>Nama kategori</th>
                  <th>Deskripsi</th>
                  <th>Jumlah laporan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map((category) => {
                  const used = Number(category.report_count || 0) > 0;

                  return (
                    <tr key={category.category_id}>
                      <td><b>{category.category_name}</b></td>
                      <td className="admin-master-description">
                        {category.description || '-'}
                      </td>
                      <td>
                        <span className="admin-master-count">
                          <ClipboardList size={13} />
                          {numberFormat.format(Number(category.report_count || 0))}
                        </span>
                      </td>
                      <td>
                        <div className="admin-master-actions">
                          <button
                            type="button"
                            className="edit"
                            onClick={() => openEdit(category)}
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="delete"
                            onClick={() => openDelete(category)}
                            disabled={used}
                            title={used
                              ? 'Kategori masih digunakan'
                              : 'Hapus kategori'}
                          >
                            <Trash2 size={14} />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editor && (
        <div
          className="admin-master-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setEditor(null);
            }
          }}
        >
          <div
            className="admin-master-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-master-modal-title"
          >
            <div className="admin-master-modal-heading">
              <div>
                <span>{editor.type === 'areas' ? 'DATA WILAYAH' : 'KATEGORI LAPORAN'}</span>
                <h2 id="admin-master-modal-title">
                  {editor.mode === 'create' ? 'Tambah' : 'Edit'}{' '}
                  {editor.type === 'areas' ? 'Wilayah' : 'Kategori'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup formulir"
                onClick={() => !saving && setEditor(null)}
                disabled={saving}
              >
                <X size={19} />
              </button>
            </div>

            <form className="admin-master-form" onSubmit={handleSave}>
              {editor.type === 'areas' ? (
                <>
                  <label>
                    Kelurahan / Desa
                    <input
                      type="text"
                      value={form.village_name}
                      onChange={(event) =>
                        setForm({ ...form, village_name: event.target.value })
                      }
                      maxLength={150}
                      placeholder="Contoh: Ketintang"
                      required
                      autoFocus
                    />
                  </label>

                  <label>
                    Kecamatan
                    <input
                      type="text"
                      value={form.district_name}
                      onChange={(event) =>
                        setForm({ ...form, district_name: event.target.value })
                      }
                      maxLength={150}
                      placeholder="Contoh: Gayungan"
                      required
                    />
                  </label>

                  <label>
                    Kabupaten / Kota
                    <input
                      type="text"
                      value={form.regency_name}
                      onChange={(event) =>
                        setForm({ ...form, regency_name: event.target.value })
                      }
                      maxLength={150}
                      placeholder="Contoh: Surabaya"
                      required
                    />
                  </label>

                  <div className="admin-master-map-section">
                    <div className="admin-master-map-heading">
                      <div>
                        <b>
                          <MapPin size={16} />
                          Lokasi dan batas wilayah
                        </b>
                        <p>
                          Cari lokasi berdasarkan nama wilayah, lalu pilih hasil yang memiliki batas geografis.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleMapSearch}
                        disabled={mapSearchLoading}
                      >
                        <Search size={15} />
                        {mapSearchLoading ? 'Mencari...' : 'Cari di peta'}
                      </button>
                    </div>

                    {mapSearchResults.length > 0 && (
                      <div className="admin-master-map-results">
                        <strong>Hasil pencarian</strong>

                        {mapSearchResults.map((result) => {
                          const hasPolygon = [
                            'Polygon',
                            'MultiPolygon',
                          ].includes(result.geojson?.type);

                          return (
                            <button
                              type="button"
                              key={result.place_id}
                              className={
                                String(result.place_id) === selectedMapPlaceId
                                  ? 'selected'
                                  : ''
                              }
                              onClick={() => selectMapResult(result)}
                            >
                              <span>
                                <b>{result.display_name}</b>
                                <small>
                                  {result.category || 'Lokasi'} · {result.type || 'Wilayah'}
                                </small>
                              </span>

                              <em className={hasPolygon ? 'has-boundary' : ''}>
                                {hasPolygon ? 'Ada batas wilayah' : 'Titik / garis saja'}
                              </em>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="admin-master-map-frame">
                      <MapContainer
                        key={editor.id || 'new-area'}
                        center={DEFAULT_MAP_CENTER}
                        zoom={12}
                        scrollWheelZoom
                        style={{ width: '100%', height: '100%' }}
                      >
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />

                        <AreaMapViewport
                          boundary={boundaryGeoJSON}
                          position={mapPosition}
                        />

                        {boundaryGeoJSON && (
                          <GeoJSON
                            data={boundaryGeoJSON}
                            style={{
                              color: '#17643A',
                              weight: 3,
                              fillColor: '#64A779',
                              fillOpacity: 0.23,
                            }}
                          />
                        )}

                        {!boundaryGeoJSON && mapPosition && (
                          <Marker
                            position={[
                              mapPosition.latitude,
                              mapPosition.longitude,
                            ]}
                            icon={areaMarkerIcon}
                          >
                            <Popup>Lokasi hasil pencarian</Popup>
                          </Marker>
                        )}
                      </MapContainer>
                    </div>

                    <div className="admin-master-map-status">
                      {boundaryGeoJSON
                        ? 'Batas wilayah tersedia dan siap disimpan.'
                        : mapPosition
                          ? 'Lokasi ditemukan, tetapi belum ada batas wilayah yang dipilih.'
                          : 'Peta akan menampilkan lokasi setelah pencarian dilakukan.'}
                    </div>

                    <small className="admin-master-map-attribution">
                      Data peta © OpenStreetMap contributors.
                    </small>
                  </div>
                </>
              ) : (
                <>
                  <label>
                    Nama kategori
                    <input
                      type="text"
                      value={form.category_name}
                      onChange={(event) =>
                        setForm({ ...form, category_name: event.target.value })
                      }
                      maxLength={120}
                      placeholder="Contoh: Jalan Rusak"
                      required
                      autoFocus
                    />
                  </label>

                  <label>
                    Deskripsi kategori
                    <textarea
                      value={form.description}
                      onChange={(event) =>
                        setForm({ ...form, description: event.target.value })
                      }
                      rows={4}
                      placeholder="Deskripsi kategori (opsional)"
                    />
                  </label>
                </>
              )}

              <div className="admin-master-modal-footer">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => !saving && setEditor(null)}
                  disabled={saving}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={saving}
                >
                  {saving ? 'Menyimpan...' : 'Simpan data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminActionModal
        open={Boolean(deleteTarget)}
        title="Hapus data master?"
        description={deleteTarget
          ? `${deleteTarget.title}. ${deleteTarget.description}`
          : ''}
        tone="danger"
        confirmLabel="Ya, hapus"
        cancelLabel="Batal"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
