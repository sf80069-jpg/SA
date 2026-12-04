import { useEffect, useRef, useState, useTransition } from 'react';
import { Link } from 'react-router';
import { useRouter } from 'next/navigation';
import { createPublicationAction } from '@/app/(frontend)/actions';
import { mapCoordinatesToPercent } from '@/lib/map-coordinates';

const species = ['Perro', 'Gato', 'Conejo', 'Ave', 'Roedor', 'Reptil', 'Otro'];
const sizes = ['Pequeño (< 5 kg)', 'Mediano (5–20 kg)', 'Grande (> 20 kg)'];
const genders = ['Macho', 'Hembra', 'Desconocido'];

async function compressImageToDataUrl(file: File, maxDimension = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no válido.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result ?? ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

export default function FoundForm() {
  const [form, setForm] = useState({
    species: '', breed: '', size: '', gender: '',
    characteristics: '', comments: '', radius: 3,
  });

  const [zoneName, setZoneName] = useState('Buenos Aires, Argentina');
  const [location, setLocation] = useState({ x: 52, y: 52 });
  const [coords, setCoords] = useState({ lat: -34.6037, lng: -58.3816 });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import('leaflet').Map | null>(null);
  const markerInstanceRef = useRef<import('leaflet').CircleMarker | null>(null);
  const geocodeTimeoutRef = useRef<number | null>(null);

  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const updatePointOnMap = (lat: number, lng: number, zoom?: number) => {
    setCoords({ lat, lng });
    setLocation(mapCoordinatesToPercent(lat, lng));
    setMapError(null);

    markerInstanceRef.current?.setLatLng([lat, lng]);
    if (zoom && mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], zoom);
    }

    if (geocodeTimeoutRef.current !== null) {
      window.clearTimeout(geocodeTimeoutRef.current);
    }

    geocodeTimeoutRef.current = window.setTimeout(async () => {
      try {
        const query = new URLSearchParams({
          format: 'jsonv2',
          lat: String(lat),
          lon: String(lng),
          zoom: '16',
          addressdetails: '1',
          'accept-language': 'es',
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`);
        if (!response.ok) throw new Error('No se pudo consultar la dirección.');
        const data = await response.json();
        const address = data.address || {};
        const zone =
          address.suburb ||
          address.neighbourhood ||
          address.city_district ||
          address.city ||
          data.display_name;
        if (zone) setZoneName(zone);
      } catch {
        setMapError('No se pudo identificar el barrio automáticamente. Podés escribirlo arriba.');
      }
    }, 900);
  };

  useEffect(() => {
    let disposed = false;

    const initializeMap = async () => {
      const L = await import('leaflet');
      const mapRoot = mapContainerRef.current;
      if (disposed || !mapRoot) return;

      const map = L.map(mapRoot, { zoomControl: true }).setView([-34.6037, -58.3816], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const marker = L.circleMarker([-34.6037, -58.3816], {
        radius: 10,
        color: '#ffffff',
        weight: 3,
        fillColor: '#10B981',
        fillOpacity: 1,
      }).addTo(map);

      mapInstanceRef.current = map;
      markerInstanceRef.current = marker;

      map.on('click', ({ latlng }) => {
        updatePointOnMap(latlng.lat, latlng.lng);
      });

      setIsMapReady(true);
    };

    void initializeMap().catch(() => {
      if (!disposed) setMapError('No se pudo cargar el mapa. Revisá tu conexión.');
    });

    return () => {
      disposed = true;
      if (geocodeTimeoutRef.current !== null) window.clearTimeout(geocodeTimeoutRef.current);
      mapInstanceRef.current?.remove();
    };
  }, []);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setMapError('Tu navegador no soporta geolocalización. Tocá directamente en el mapa.');
      return;
    }

    setIsLocating(true);
    setMapError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        updatePointOnMap(pos.coords.latitude, pos.coords.longitude, 16);
      },
      () => {
        setIsLocating(false);
        setMapError('No pudimos acceder a tu GPS. Activá los permisos o tocá el punto exacto en el mapa.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhotoSelect = (file?: File) => {
    if (!file) return;
    setPhoto(file);
    const objectUrl = URL.createObjectURL(file);
    setPhotoPreview(objectUrl);
  };

  const publish = () => {
    setResult(null);
    startTransition(async () => {
      let photoData: string | undefined;
      if (photo) {
        try {
          photoData = await compressImageToDataUrl(photo);
        } catch {
          setResult({ success: false, message: 'No se pudo procesar la foto seleccionada.' });
          return;
        }
      }

      const response = await createPublicationAction({
        breed: form.breed,
        characteristics: form.characteristics,
        comments: form.comments,
        gender: form.gender,
        locationX: location.x,
        locationY: location.y,
        name: 'Sin nombre',
        photo: photoData,
        radius: form.radius,
        size: form.size,
        species: form.species,
        type: 'found',
        zoneName,
      });

      if (!response.ok) {
        setResult({ success: false, message: response.error });
        return;
      }

      setResult({ success: true, message: '¡Publicación exitosa! El hallazgo ya aparece en el mapa y en tu perfil.' });
      setForm({
        species: '', breed: '', size: '', gender: '',
        characteristics: '', comments: '', radius: 3,
      });
      setPhoto(null);
      setPhotoPreview(null);
      router.refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const inputClass = "w-full px-3 py-2.5 rounded-xl border text-sm outline-none";
  const inputStyle = { borderColor: 'var(--color-border)', backgroundColor: 'var(--color-background)' };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 md:py-10">
      <div className="mb-7">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-700 mb-3 text-white" style={{ backgroundColor: '#10B981' }}>
          🐾 MASCOTA ENCONTRADA
        </div>
        <h1 className="text-3xl font-700" style={{ fontFamily: 'var(--font-display)' }}>¿Encontraste una mascota?</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-muted-foreground)' }}>
          Reportá el hallazgo marcando el lugar donde la viste y subiendo una foto.
        </p>
      </div>

      {result && (
        <div
          className={`mb-5 rounded-2xl border p-4 ${result.success ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}
          role="status"
        >
          <p className="font-700">{result.message}</p>
          {result.success && (
            <div className="mt-2 flex gap-4 text-sm font-700 underline">
              <Link to="/location">Ver en el mapa →</Link>
              <Link to="/profile">Mis publicaciones →</Link>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border p-5 md:p-6 flex flex-col gap-5" style={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--color-border)' }}>
        {/* Animal data */}
        <div>
          <p className="text-xs font-700 uppercase tracking-wider mb-3" style={{ color: 'var(--color-muted-foreground)' }}>Descripción del animal</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-600 mb-1.5">Especie *</label>
              <select value={form.species} onChange={e => setForm({ ...form, species: e.target.value })} className={inputClass + ' cursor-pointer'} style={inputStyle}>
                <option value="">Seleccioná</option>
                {species.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-600 mb-1.5">Raza estimada</label>
              <input value={form.breed} onChange={e => setForm((prev) => ({ ...prev, breed: e.target.value }))} className={inputClass} style={inputStyle} placeholder="Mestizo / Desconocido" />
            </div>
            <div>
              <label className="block text-sm font-600 mb-1.5">Tamaño *</label>
              <select value={form.size} onChange={e => setForm({ ...form, size: e.target.value })} className={inputClass + ' cursor-pointer'} style={inputStyle}>
                <option value="">Seleccioná</option>
                {sizes.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-600 mb-1.5">Género aparente</label>
              <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })} className={inputClass + ' cursor-pointer'} style={inputStyle}>
                <option value="">Seleccioná</option>
                {genders.map(g => <option key={g}>{g}</option>)}
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-600 mb-1.5">Características físicas observables</label>
            <textarea
              value={form.characteristics}
              onChange={e => setForm((prev) => ({ ...prev, characteristics: e.target.value }))}
              rows={2}
              className={inputClass}
              style={inputStyle}
              placeholder="Color, marcas, collar, chip visible..."
            />
          </div>
        </div>

        {/* Photo (Cámara directa o Galería) */}
        <div>
          <p className="text-xs font-700 uppercase tracking-wider mb-3" style={{ color: 'var(--color-muted-foreground)' }}>Fotografía del hallazgo</p>

          {photoPreview && (
            <div className="mb-3 relative overflow-hidden rounded-2xl border" style={{ borderColor: '#10B981' }}>
              <img src={photoPreview} alt="Vista previa" className="w-full max-h-60 object-cover" />
              <button
                type="button"
                onClick={() => { setPhoto(null); setPhotoPreview(null); }}
                className="absolute top-2 right-2 rounded-full bg-black/70 px-3 py-1 text-xs font-600 text-white"
              >
                ✕ Quitar
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label
              className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed rounded-2xl p-4 cursor-pointer hover:border-emerald-400 transition-all text-center active:scale-95"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => handlePhotoSelect(e.target.files?.[0])}
              />
              <span className="text-2xl">📸</span>
              <span className="text-xs font-700">Sacar foto ahora</span>
            </label>

            <label
              className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed rounded-2xl p-4 cursor-pointer hover:border-emerald-400 transition-all text-center active:scale-95"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => handlePhotoSelect(e.target.files?.[0])}
              />
              <span className="text-2xl">🖼️</span>
              <span className="text-xs font-700">Elegir de galería</span>
            </label>
          </div>
        </div>

        {/* Geolocation flexible */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-700 uppercase tracking-wider" style={{ color: 'var(--color-muted-foreground)' }}>
              Ubicación donde la encontraste
            </p>
            <button
              type="button"
              onClick={handleUseCurrentGps}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-700 text-white shadow-sm active:scale-95 transition-transform"
              style={{ backgroundColor: '#10B981' }}
            >
              <span>📍</span>
              <span>{isLocating ? 'Obteniendo GPS…' : 'Usar mi GPS actual'}</span>
            </button>
          </div>

          <label className="block text-sm font-600 mb-1.5">Barrio, calle o referencia *</label>
          <input
            value={zoneName}
            onChange={e => setZoneName(e.target.value)}
            className={inputClass}
            style={inputStyle}
            placeholder="Ej: Plaza Serrano, Palermo"
            autoComplete="off"
          />
          <p className="text-[11px] mt-1" style={{ color: 'var(--color-muted-foreground)' }}>
            Tocá directamente en el mapa el punto exacto donde viste a la mascota (Lat: {coords.lat.toFixed(4)} · Lon: {coords.lng.toFixed(4)}).
          </p>

          {mapError && (
            <p className="mt-2 text-xs text-amber-600 font-600">{mapError}</p>
          )}

          <div className="relative mt-3 overflow-hidden rounded-xl border" style={{ height: '230px', borderColor: 'var(--color-border)' }}>
            <div ref={mapContainerRef} className="h-full w-full" />
            {!isMapReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-sm font-600 text-slate-600">
                Cargando mapa…
              </div>
            )}
          </div>

          <div className="mt-3">
            <label className="block text-sm font-600 mb-1.5">Radio de coincidencia: <span style={{ color: '#10B981' }}>{form.radius} km</span></label>
            <input type="range" min={1} max={10} value={form.radius} onChange={e => setForm({ ...form, radius: +e.target.value })} className="w-full" style={{ accentColor: '#10B981' }} />
          </div>
        </div>

        {/* Comments */}
        <div>
          <label className="block text-sm font-600 mb-1.5">Estado del animal y comentarios</label>
          <textarea
            value={form.comments}
            onChange={e => setForm((prev) => ({ ...prev, comments: e.target.value }))}
            rows={3}
            className={inputClass}
            style={inputStyle}
            placeholder="¿Cómo lo encontraste? ¿Está asustado, herido, con collar? ¿Dónde está ahora?"
          />
        </div>

        <button
          type="button"
          onClick={publish}
          disabled={isPending}
          className="w-full py-3.5 rounded-xl font-700 text-white transition-all hover:opacity-90 active:scale-[0.99]"
          style={{ backgroundColor: '#10B981' }}
        >
          {isPending ? 'Publicando hallazgo…' : '🐾 Publicar hallazgo'}
        </button>
      </div>
    </div>
  );
}