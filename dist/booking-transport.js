const visitOpens = 8 * 60;
const visitCloses = 21 * 60;
const visitWindowMinutes = 2 * 60;
const regularPrepMinutes = 2 * 60;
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

const visitWindows = Array.from({ length: Math.ceil((visitCloses - visitOpens) / visitWindowMinutes) }, (_, index) => {
  const minute = visitOpens + index * visitWindowMinutes;
  return { minute, start: visitTime(minute), end: visitTime(Math.min(minute + visitWindowMinutes, visitCloses)) };
});

function planVisitRequests(ride, now = new Date()) {
  const travel = ride.duration?.to ?? 0;
  const current = jakartaVisitClock(now);
  const roundUp = now.getUTCSeconds() || now.getUTCMilliseconds() ? 1 : 0;

  const ready = new Date(`${current.date}T00:00:00Z`);
  // Use WIB calendar minutes even when the lead time crosses midnight.
  ready.setUTCMinutes(current.minute + roundUp + regularPrepMinutes + travel);
  const readyDate = ready.toISOString().slice(0, 10);
  const readyMinute = Math.max(visitOpens, ready.getUTCHours() * 60 + ready.getUTCMinutes());
  const nextDay = !isServiceDay(readyDate) || readyMinute > visitWindows.at(-1).minute;
  const firstDate = nextDay ? nextServiceDate(readyDate) : readyDate;
  const firstMinute = nextDay ? visitOpens : readyMinute;

  function windowsOn(date) {
    if (date < firstDate || !isServiceDay(date)) return [];
    return date === firstDate ? visitWindows.filter(window => window.minute >= firstMinute) : visitWindows;
  }

  return { current, firstDate, windowsOn };
}

function travelWindow(distance) {
  const from = Math.ceil(distance * 60 / 25);
  return { from, to: from + 30 };
}

function initializeBookingTransport(form, onChange) {
  const { province, city, district, village, postalCode } = form.elements;
  const areaDraftKey = 'textilecare-booking-area-draft';
  const areaFields = [[province, updateProvince], [city, updateCity], [district, updateDistrict], [village, updateVillage]];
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
    const region = selectedCity?.[2] ?? '';
    const area = [selectedVillage?.[1], selectedDistrict?.[1], selectedCity?.[1]].filter(Boolean).join(', ');
    const coordinates = [selectedVillage?.[2], selectedDistrict?.[2], selectedCity?.[3]]
      .find(point => point?.every(Number.isFinite));
    // Kepulauan Seribu requires a separate route confirmation.
    const distance = coordinates && selectedCity[0] !== '31.01'
      ? estimatedRoadKm({ latitude: coordinates[0], longitude: coordinates[1] }) : null;
    return {
      region, area,
      postalCode: postalCode.value,
      duration: distance === null ? null : travelWindow(distance)
    };
  }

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

  return { read, reset };
}
