const regularDailyCapacity = 4;
const visitOpens = 8 * 60;
const visitCloses = 21 * 60;
const regularPrepMinutes = 2 * 60;
const instantRate = 3000;
const transportOrigin = { latitude: -6.36851, longitude: 106.83312 };
const jakartaClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit'
});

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
    && booking.transport.region === region && booking.date === date)
    .map(booking => booking.arrivalTime ?? (typeof booking.time === 'string' ? booking.time.split('–')[0] : ''))
    .filter(time => typeof time === 'string' && time);
}

function jakartaVisitClock(now = new Date()) {
  const time = Object.fromEntries(jakartaClock.formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: `${time.year}-${time.month}-${time.day}`, minute: Number(time.hour) * 60 + Number(time.minute) };
}

function isServiceDay(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return Number.isInteger(day) && day !== 0;
}

function visitTime(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}.${String(minutes % 60).padStart(2, '0')}`;
}

function visitMinutes(time) {
  if (!/^\d{2}\.[0-5]\d$/.test(time)) return NaN;
  const [hour, minute] = time.split('.').map(Number);
  return hour * 60 + minute;
}

function planVisitArrivals(mode, ride, bookings, now = new Date()) {
  const regular = mode === 'regular';
  const travel = ride.duration?.to ?? 0;
  const supportsRoute = regular || !ride.region || ride.duration !== null;
  const current = jakartaVisitClock(now);
  const roundUp = now.getUTCSeconds() || now.getUTCMilliseconds() ? 1 : 0;
  const ready = new Date(`${current.date}T00:00:00Z`);
  // Work in WIB calendar minutes so a lead time that crosses midnight keeps the right date.
  ready.setUTCMinutes(current.minute + roundUp + (regular ? regularPrepMinutes : 0) + travel);
  let startDate = ready.toISOString().slice(0, 10);
  let startMinute = Math.max(visitOpens, ready.getUTCHours() * 60 + ready.getUTCMinutes());
  if (!isServiceDay(startDate) || startMinute >= visitCloses) {
    startDate = nextServiceDate(startDate);
    startMinute = visitOpens;
  }

  function reservedOn(date) {
    return regular && ride.region ? regularSlots(bookings, ride.region, date) : [];
  }

  function firstTimeOn(date) {
    if (!supportsRoute || date < startDate || !isServiceDay(date)) return '';
    const taken = reservedOn(date);
    if (taken.length >= regularDailyCapacity) return '';
    let minute = date === startDate ? startMinute : visitOpens;
    while (minute < visitCloses && taken.includes(visitTime(minute))) minute++;
    return minute < visitCloses ? visitTime(minute) : '';
  }

  function canArrive(date, time) {
    const firstTime = firstTimeOn(date);
    const minute = visitMinutes(time);
    return Boolean(firstTime && minute >= visitMinutes(firstTime)
      && minute < visitCloses && !reservedOn(date).includes(time));
  }

  let firstDate = startDate;
  while (supportsRoute && !firstTimeOn(firstDate)) firstDate = nextServiceDate(firstDate);
  return { firstDate, firstTimeOn, canArrive, supportsRoute };
}

function travelWindow(distance) {
  const from = Math.ceil(distance * 60 / 25);
  return { from, to: from + 30 };
}

function travelDurationLabel({ from, to }) {
  return `${from}–${to} menit`;
}

function initializeBookingTransport(form, onChange) {
  const { province, city, district, village, postalCode, transport: modes } = form.elements;
  const areaDraftKey = 'textilecare-booking-area-draft';
  const areaFields = [[province, updateProvince], [city, updateCity], [district, updateDistrict], [village, updateVillage]];
  const instantLabel = form.querySelector('#booking-instant-rate');
  const instantDistance = form.querySelector('#booking-instant-distance');
  const instantFee = form.querySelector('#booking-instant-fee');
  form.querySelector('#booking-instant-tariff').textContent = `${rupiah.format(instantRate)}/km`;
  let selectedCity;
  let selectedDistrict;
  let selectedVillage;

  function setOptions(select, placeholder, areas = []) {
    select.replaceChildren(new Option(placeholder, '', true, true),
      ...areas.map(([code, name]) => new Option(name, code)));
    select.disabled = areas.length === 0;
  }

  function updateVillage() {
    selectedVillage = selectedDistrict?.[3].find(([code]) => code === village.value);
    const code = selectedVillage?.[3];
    const placeholder = selectedVillage ? 'Kode pos tidak tersedia' : 'Pilih kelurahan/desa';
    postalCode.replaceChildren(new Option(code || placeholder, code || '', true, true));
    postalCode.disabled = !code;
  }

  function updateDistrict() {
    selectedDistrict = selectedCity?.[4].find(([code]) => code === district.value);
    setOptions(village, selectedDistrict ? 'Pilih kelurahan/desa' : 'Pilih kecamatan', selectedDistrict?.[3]);
    updateVillage();
  }

  function updateCity() {
    selectedCity = bookingAreas.find(([code]) => code === city.value && code.startsWith(`${province.value}.`));
    setOptions(district, selectedCity ? 'Pilih kecamatan' : 'Pilih kota/kabupaten', selectedCity?.[4]);
    updateDistrict();
  }

  function updateProvince() {
    const cities = bookingAreas.filter(([code]) => code.startsWith(`${province.value}.`));
    setOptions(city, province.value ? 'Pilih kota/kabupaten' : 'Pilih provinsi', cities);
    updateCity();
  }

  function serializeArea() {
    const draft = new URLSearchParams();
    for (const [select] of areaFields) {
      if (select.value) draft.set(select.name, select.value);
    }
    return draft.toString();
  }

  function restoreArea(saved) {
    const draft = new URLSearchParams(saved);
    for (const [select, update] of areaFields) {
      const code = draft.get(select.name);
      select.value = [...select.options].some(option => option.value === code) ? code : '';
      update();
    }
  }

  function reset() {
    updateProvince();
    writeSessionDraft(areaDraftKey, serializeArea());
  }

  function read() {
    const mode = modes.value;
    const instant = mode === 'instant';
    const region = selectedCity?.[2] ?? '';
    const area = [selectedVillage?.[1], selectedDistrict?.[1], selectedCity?.[1]].filter(Boolean).join(', ');
    const coordinates = [selectedVillage?.[2], selectedDistrict?.[2], selectedCity?.[3]]
      .find(point => point?.every(Number.isFinite));
    // Kepulauan Seribu requires a separate route confirmation.
    const distance = coordinates && selectedCity[0] !== '31.01'
      ? estimatedRoadKm({ latitude: coordinates[0], longitude: coordinates[1] }) : null;
    const instantFee = distance === null ? null : distance * instantRate;
    return {
      mode, region, area,
      postalCode: postalCode.value,
      distanceKm: instant ? distance : null,
      fee: !region ? null : (instant ? instantFee : 0),
      duration: distance === null ? null : travelWindow(distance),
      instantDistance: distance,
      instantFee
    };
  }

  function refresh() {
    const { area, instantDistance: distance, instantFee: fee } = read();
    instantLabel.hidden = !area;
    instantDistance.textContent = !area ? '' : distance === null ? 'Jarak perlu konfirmasi' : `±${distance} km`;
    instantFee.textContent = fee === null ? '' : rupiah.format(fee);
    instantFee.hidden = fee === null;
  }

  for (const input of modes) input.addEventListener('change', onChange);
  for (const [select, update] of areaFields) {
    select.addEventListener('change', event => {
      update();
      writeSessionDraft(areaDraftKey, serializeArea());
      onChange(event);
    });
  }

  const savedArea = readSessionDraft(areaDraftKey);
  if (savedArea === null) updateProvince();
  else restoreArea(savedArea);

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const draft = readSessionDraft(areaDraftKey);
    if (draft === null || draft === serializeArea()) return;
    restoreArea(draft);
    onChange();
  });

  return { read, refresh, reset };
}
