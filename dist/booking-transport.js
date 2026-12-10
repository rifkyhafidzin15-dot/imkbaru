const regularDailyCapacity = 4;
const visitOpens = 8 * 60;
const visitCloses = 21 * 60;
const regularPrepMinutes = 2 * 60;
const instantRate = 3000;
const transportOrigin = { latitude: -6.36851, longitude: 106.83312 };
// Area reference points: GeoNames, geocode-wilayah-indonesia, and Jakarta JDIH.
const visitCities = [
  ['Jakarta Selatan', 'Jakarta', -6.28382, 106.80486, ['jaksel', 'jak sel', 'jkt selatan', 'south jakarta']],
  ['Jakarta Pusat', 'Jakarta', -6.18234, 106.84287, ['jakpus', 'jkt pusat', 'central jakarta']],
  ['Jakarta Timur', 'Jakarta', -6.26289, 106.88223, ['jaktim', 'jkt timur', 'east jakarta']],
  ['Jakarta Barat', 'Jakarta', -6.13686, 106.81507, ['jakbar', 'jkt barat', 'west jakarta']],
  ['Jakarta Utara', 'Jakarta', -6.13620, 106.90069, ['jakut', 'jkt utara', 'north jakarta']],
  ['Kepulauan Seribu', 'Jakarta', null, null, ['pulau seribu']],
  ['Jakarta', 'Jakarta', -6.21462, 106.84513, ['dki jakarta']],
  ['Depok', 'Depok', -6.3996, 106.8186, ['kota depok']],
  ['Kabupaten Bogor', 'Bogor', -6.4851, 106.8420, ['kab bogor']],
  ['Bogor', 'Bogor', -6.59630, 106.79724, ['kota bogor']],
  ['Tangerang Selatan', 'Tangerang', -6.35587, 106.71345, ['tangsel', 'south tangerang']],
  ['Kabupaten Tangerang', 'Tangerang', -6.17619, 106.63822, ['kab tangerang']],
  ['Tangerang', 'Tangerang', -6.24126, 106.74411, ['kota tangerang']],
  ['Kabupaten Bekasi', 'Bekasi', -6.23499, 106.99454, ['kab bekasi']],
  ['Bekasi', 'Bekasi', -6.2349, 106.9896, ['kota bekasi']]
];
const visitDistricts = [
  ['Tebet Barat', 'Jakarta Selatan', -6.23292, 106.84853],
  ['Tebet Timur', 'Jakarta Selatan', -6.22859, 106.85805],
  ['Tebet', 'Jakarta Selatan', -6.23075, 106.85329],
  ['Jagakarsa', 'Jakarta Selatan', -6.32834, 106.82213],
  ['Lenteng Agung', 'Jakarta Selatan', -6.32382, 106.83750],
  ['Pasar Minggu', 'Jakarta Selatan', -6.28576, 106.84024],
  ['Cilandak Timur', 'Jakarta Selatan', -6.30670, 106.81053],
  ['Kebayoran Baru', 'Jakarta Selatan', -6.24833, 106.80272, ['kby baru']],
  ['Kebayoran Lama', 'Jakarta Selatan', -6.24824, 106.78294, ['kby lama']],
  ['Mampang Prapatan', 'Jakarta Selatan', -6.24484, 106.82881, ['mampang']],
  ['Pancoran', 'Jakarta Selatan', -6.24846, 106.84126],
  ['Setiabudi', 'Jakarta Selatan', -6.20794, 106.82358, ['setia budi']],
  ['Pesanggrahan', 'Jakarta Selatan', -6.25691, 106.75712],
  ['Jatinegara', 'Jakarta Timur', -6.23333, 106.88333],
  ['Pondok Cina', 'Depok', -6.36851, 106.83312, ['pondok cina beji', 'poncin']],
  ['Cibinong', 'Kabupaten Bogor', -6.4851, 106.8420],
  ['Ciputat Timur', 'Tangerang Selatan', -6.29691, 106.75519],
  ['Ciputat', 'Tangerang Selatan', -6.30767, 106.72746],
  ['Pondok Aren', 'Tangerang Selatan', -6.26545, 106.71379]
];
const cityByName = new Map(visitCities.map(city => [city[0], city]));
const otherAreas = /\b(?:bengkulu|bandung|karawang|cianjur|sukabumi|serang|cilegon|sleman|yogyakarta|jogja)\b/;
const jakartaClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit'
});

function addressArea(address) {
  const parts = address.toLowerCase().split(/[,;\n]+/).map(part => {
    let text = part.split(/\bpatokan\b/, 1)[0].replace(/[^a-z0-9]+/g, ' ').replace(/\b\d{5}\b/g, '').trim();
    if (/^(?:jl|jln|jalan|gg|gang|blok|komplek|kompleks)\b/.test(text)) {
      const marker = text.search(/\b(?:kelurahan|kel|kecamatan|kec|kota|kabupaten|kab)\b/);
      text = marker < 0 ? text.replace(/^.*?\b(?:no(?:mor)?\s*)?\d{1,4}[a-z]?\b/, '').trim() : text.slice(marker);
      if (/^(?:jl|jln|jalan|gg|gang|blok|komplek|kompleks)\b/.test(text)) return '';
    }
    return text ? ` ${text.replace(/\s+/g, ' ')} ` : '';
  }).filter(Boolean);
  if (parts.some(part => otherAreas.test(part))) return null;

  const matches = ([name, , , , aliases = []]) =>
    [name.toLowerCase(), ...aliases].some(alias => parts.some(part => part.includes(` ${alias} `)));
  const cities = visitCities.filter(matches);
  if (new Set(cities.map(city => city[1])).size > 1) return null;

  const city = cities[0];
  const broadCity = city && city[0] === city[1] && !parts.some(part => part.includes(` kota ${city[0].toLowerCase()} `));
  const districts = visitDistricts.filter(location => matches(location) &&
    (!city || location[1] === city[0] || (broadCity && cityByName.get(location[1])[1] === city[1])));
  if (!city && new Set(districts.map(district => district[1])).size > 1) return null;
  const district = districts[0];
  const area = district ? cityByName.get(district[1]) : city;
  if (!area) return null;
  const [, , latitude, longitude] = district ?? area;
  return { region: area[1], label: district ? `${district[0]}, ${area[0]}` : area[0], latitude, longitude };
}

function estimatedRoadKm({ latitude, longitude }) {
  if (latitude === null || longitude === null) return null;
  const radians = Math.PI / 180;
  const lat = transportOrigin.latitude * radians;
  const toLat = latitude * radians;
  const latDelta = toLat - lat;
  const lonDelta = (longitude - transportOrigin.longitude) * radians;
  const haversine = Math.sin(latDelta / 2) ** 2 + Math.cos(lat) * Math.cos(toLat) * Math.sin(lonDelta / 2) ** 2;
  const straightKm = 6371 * 2 * Math.asin(Math.sqrt(haversine));
  // Adjust the straight-line reference for a typical road detour and show whole kilometres.
  return Math.max(1, Math.round(straightKm * 1.3));
}

function nextServiceDate(key) {
  const date = new Date(`${key}T00:00:00Z`);
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (date.getUTCDay() === 0);
  return date.toISOString().slice(0, 10);
}

function regularSlots(bookings, region, date) {
  return bookings.filter(booking => booking?.transport?.mode === 'regular'
    && booking.transport.region === region && booking.date === date && typeof booking.time === 'string')
    .map(booking => booking.time.split('–')[0]);
}

function nextDeparture(preparation, now = new Date()) {
  const time = Object.fromEntries(jakartaClock.formatToParts(now).map(({ type, value }) => [type, value]));
  const today = `${time.year}-${time.month}-${time.day}`;
  const minutes = Number(time.hour) * 60 + Number(time.minute);
  const ready = Math.max(visitOpens, minutes) + preparation;
  if (new Date(`${today}T00:00:00Z`).getUTCDay() === 0 || ready >= visitCloses) {
    return { date: nextServiceDate(today), minute: visitOpens + preparation, immediate: false };
  }
  return { date: today, minute: ready, immediate: preparation === 0 && minutes >= visitOpens };
}

function visitTime(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}.${String(minutes % 60).padStart(2, '0')}`;
}

function regularDeparture(region, bookings, now = new Date()) {
  let { date, minute } = nextDeparture(regularPrepMinutes, now);
  while (true) {
    const taken = regularSlots(bookings, region, date);
    if (taken.length < regularDailyCapacity) {
      while (minute < visitCloses && taken.includes(visitTime(minute))) minute++;
      if (minute < visitCloses) {
        return { date, from: visitTime(minute), to: visitTime(Math.min(visitCloses, minute + 60)) };
      }
    }
    date = nextServiceDate(date);
    minute = visitOpens + regularPrepMinutes;
  }
}

function travelWindow(distance) {
  const from = Math.ceil(distance * 60 / 25);
  return { from, to: from + 30 };
}

function travelDurationLabel({ from, to }) {
  return `${from}–${to} menit`;
}

function arrivalAfterDeparture(distance, date, time) {
  const [hour, minute] = time.split('.').map(Number);
  const departure = hour * 60 + minute;
  const travel = travelWindow(distance);
  return {
    date, departure: time,
    from: visitTime(departure + travel.from), to: visitTime(departure + travel.to)
  };
}

function initializeBookingTransport(form, onChange) {
  const address = form.elements.address;
  const modes = form.elements.transport;
  const addressFeedback = form.querySelector('#booking-address-area');
  const estimate = form.querySelector('#booking-instant-estimate');
  const instantLabel = form.querySelector('#booking-instant-rate');
  form.querySelector('#booking-instant-tariff').textContent = `Prioritas · ${rupiah.format(instantRate)}/km`;
  const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });
  let lastAddress;
  let place;
  let distance;
  let priorityFee;

  function read() {
    const mode = modes.value;
    if (lastAddress !== address.value) {
      lastAddress = address.value;
      place = addressArea(address.value);
      distance = place ? estimatedRoadKm(place) : null;
      priorityFee = distance === null ? null : distance * instantRate;
    }
    const hasArea = Boolean(place);
    const instant = mode === 'instant';
    const fee = instant ? priorityFee : 0;
    return {
      mode, region: place?.region ?? '', area: place?.label ?? '',
      distanceKm: instant ? distance : null,
      fee: hasArea ? fee : null,
      duration: distance === null ? null : travelWindow(distance)
    };
  }

  function refresh(preferred) {
    const { mode, area, distanceKm, duration } = read();
    const feedback = area ? `Wilayah layanan: ${area}` : 'Cantumkan kota atau kecamatan di Jabodetabek.';
    if (addressFeedback.textContent !== feedback) {
      addressFeedback.textContent = feedback;
    }
    addressFeedback.classList.toggle('is-detected', Boolean(area));
    instantLabel.textContent = 'Isi alamat untuk cek ongkir';
    if (area) instantLabel.textContent = priorityFee === null ? 'Jarak perlu konfirmasi' : `±${distance} km · ${rupiah.format(priorityFee)}`;
    estimate.hidden = mode !== 'instant';
    let message = 'Isi alamat untuk melihat ongkir dan perkiraan tiba.';
    if (area && distanceKm === null) message = 'Rute Instan perlu dikonfirmasi.';
    if (distanceKm !== null) {
      message = `Perjalanan sekitar ${travelDurationLabel(duration)}.`;
    }
    if (distanceKm !== null && preferred) {
      const arrival = arrivalAfterDeparture(distanceKm, preferred.date, preferred.time);
      const date = dateFormatter.format(new Date(`${arrival.date}T00:00:00Z`));
      message = `Berangkat ${date}, pukul ${arrival.departure} WIB. Tiba sekitar ${arrival.from}–${arrival.to} WIB.`;
    }
    if (estimate.textContent !== message) estimate.textContent = message;
  }

  for (const input of modes) input.addEventListener('change', onChange);
  address.addEventListener('input', onChange);
  address.addEventListener('change', onChange);
  return { read, refresh };
}
