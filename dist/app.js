const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.site-nav');

if (menuButton && nav) {
  const mobileMenu = matchMedia('(max-width: 760px)');

  function setMenu(open, animated = true) {
    const wasOpen = nav.classList.contains('open');
    const changes = wasOpen !== open;
    const animateMenu = mobileMenu.matches && animated && changes;
    const from = animateMenu ? Number(getComputedStyle(nav).opacity) : 0;
    nav.classList.toggle('open', open);
    nav.inert = mobileMenu.matches && !open;
    menuButton.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
    if (!mobileMenu.matches || !animated) siteMotion.resetMenu(nav);
    else if (animateMenu) {
      nav.classList.toggle('leaving', !open);
      siteMotion.moveMenu(nav, from, open);
    }
  }

  menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (link?.hash && link.href.split('#')[0] === location.href.split('#')[0] &&
        !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menuButton.focus();
    }
  });
  mobileMenu.addEventListener('change', () => setMenu(false, false));
  window.addEventListener('pageshow', event => {
    if (event.persisted) setMenu(false, false);
  });
  setMenu(false);
  menuButton.closest('.site-header').classList.add('nav-ready');
}

const bookingForm = document.querySelector('#booking-form');
if (bookingForm) initializeBooking(bookingForm);

function initializeBooking(form) {
  const controls = form.querySelector('#booking-fields');
  const dateInput = form.elements.date;
  const photoInput = form.elements.photo;
  const timeInputs = [...form.querySelectorAll('[name="time"]')];
  const customTimeField = form.querySelector('#custom-time-field');
  const customTimeInput = form.elements.customTime;
  const prev = form.querySelector('#prev-month');
  const next = form.querySelector('#next-month');
  const days = form.querySelector('#calendar-days');
  const calendarLabel = form.querySelector('#calendar-label');
  const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' });
  const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
  const jakartaFormatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const formError = form.querySelector('#form-error');
  const status = form.querySelector('#booking-status');
  const dialog = document.querySelector('#booking-dialog');
  const summary = dialog.querySelector('#booking-summary');
  const saveError = dialog.querySelector('#booking-save-error');
  const storageKey = 'textilecare-bookings';
  let cursor = new Date(jakartaFormatter.format(new Date()) + 'T12:00:00');
  cursor.setDate(1);
  let schedule;

  function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function updateSelectedDate() {
    for (const button of days.querySelectorAll('button')) {
      const selected = button.dataset.date === dateInput.value;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('selected', selected);
    }
  }

  function renderCalendar() {
    const today = jakartaFormatter.format(new Date());
    dateInput.min = today;
    prev.disabled = dateKey(cursor).slice(0, 7) <= today.slice(0, 7);
    calendarLabel.textContent = monthFormatter.format(cursor);
    const month = document.createDocumentFragment();

    for (let index = 0; index < cursor.getDay(); index++) {
      month.append(document.createElement('span'));
    }

    const year = cursor.getFullYear();
    const monthIndex = cursor.getMonth();
    const numberOfDays = new Date(year, monthIndex + 1, 0).getDate();
    for (let day = 1; day <= numberOfDays; day++) {
      const date = new Date(year, monthIndex, day, 12);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = day;
      button.dataset.date = dateKey(date);
      button.setAttribute('aria-label', dateFormatter.format(date));
      button.disabled = button.dataset.date < today || date.getDay() === 0;
      month.append(button);
    }

    days.replaceChildren(month);
    updateSelectedDate();
  }

  days.addEventListener('click', event => {
    const button = event.target.closest('button[data-date]');
    if (button) {
      dateInput.value = button.dataset.date;
      updateSelectedDate();
      siteMotion.confirmSelection(button);
    }
  });
  dateInput.addEventListener('change', () => {
    if (dateInput.value && dateInput.value >= jakartaFormatter.format(new Date())) {
      cursor = new Date(dateInput.value + 'T12:00:00');
      cursor.setDate(1);
    }
    renderCalendar();
  });
  prev.addEventListener('click', () => {
    cursor.setMonth(cursor.getMonth() - 1);
    renderCalendar();
    if (prev.disabled) next.focus();
  });
  next.addEventListener('click', () => {
    cursor.setMonth(cursor.getMonth() + 1);
    renderCalendar();
  });

  function updateCustomTime() {
    const custom = timeInputs.some(input => input.checked && input.value === 'custom');
    customTimeInput.disabled = !custom;
    siteMotion.toggleField(customTimeField, custom);
  }

  function readCustomTime() {
    const match = customTimeInput.value.trim().match(/^([0-9]{1,2})[.:]?([0-5][0-9])$/);
    return match ? `${match[1].padStart(2, '0')}.${match[2]}` : '';
  }

  customTimeInput.addEventListener('blur', () => {
    const time = readCustomTime();
    if (time) customTimeInput.value = time;
  });
  for (const input of timeInputs) input.addEventListener('change', updateCustomTime);
  form.addEventListener('change', event => {
    if (event.target.matches('input:is([name="time"], [name="paymentMethod"])')) {
      siteMotion.confirmSelection(event.target.nextElementSibling);
    }
  });

  const requestedService = new URLSearchParams(location.search).get('service');
  if ([...form.elements.service.options].some(option => option.value === requestedService)) {
    form.elements.service.value = requestedService;
  }

  function showError(message, control) {
    formError.hidden = false;
    formError.textContent = message;
    control.focus();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    formError.hidden = true;
    status.textContent = '';
    const name = form.elements.name;
    const phone = form.elements.phone;
    const address = form.elements.address;
    const service = form.elements.service;
    const quantity = form.elements.quantity;
    const notes = form.elements.notes.value.trim();
    const required = [
      [name, 'nama contoh'], [phone, 'nomor WhatsApp contoh'], [address, 'alamat contoh'],
      [service, 'jenis layanan'], [quantity, 'jumlah atau ukuran']
    ];
    const missing = required.find(([field]) => !field.value.trim());
    if (missing) return showError(`Lengkapi ${missing[1]}.`, missing[0]);

    const digits = phone.value.trim().replace(/[^0-9]/g, '');
    if (!/^\+?[0-9 ()-]+$/.test(phone.value.trim()) || digits.length < 10 || digits.length > 15) {
      return showError('Masukkan nomor contoh yang berisi 10 sampai 15 digit.', phone);
    }

    const date = new Date(dateInput.value + 'T12:00:00');
    if (!dateInput.value || dateInput.value < jakartaFormatter.format(new Date()) || date.getDay() === 0) {
      const dateControl = dateInput.getClientRects().length ? dateInput : days.querySelector('button:not(:disabled)') || next;
      return showError('Pilih tanggal kunjungan mulai hari ini, selain Minggu.', dateControl);
    }

    const timeChoice = timeInputs.find(input => input.checked)?.value;
    if (!timeChoice) return showError('Pilih jam kunjungan.', timeInputs[0]);

    let time = timeChoice;
    if (timeChoice === 'custom') {
      time = readCustomTime();
      if (!time) return showError('Isi jam kunjungan, misalnya 14.30.', customTimeInput);
      if (time < '08.00' || time > '17.00') {
        return showError('Pilih jam kunjungan antara 08.00 dan 17.00 WIB.', customTimeInput);
      }
    }

    const photo = photoInput.files[0];
    if (photo && !photo.type.startsWith('image/')) {
      return showError('Pilih file gambar untuk foto kondisi.', photoInput);
    }

    const paymentMethod = form.elements.paymentMethod.value;
    const paymentLabels = { qris: 'QRIS', bca: 'Transfer bank BCA', gopay: 'GoPay (dompet digital)' };
    const paymentLabel = paymentLabels[paymentMethod];
    schedule = { service: service.value, date: dateInput.value, time };
    if (paymentLabel) schedule.paymentMethod = paymentMethod;
    const rows = [
      ['Nama contoh', name.value.trim()], ['WhatsApp contoh', phone.value.trim()],
      ['Alamat contoh', address.value.trim()], ['Layanan', service.selectedOptions[0].label],
      ['Jumlah atau ukuran', quantity.value.trim()], ['Tanggal', dateFormatter.format(date)],
      ['Jam (WIB)', time], ['Metode pembayaran', paymentLabel], ['Catatan', notes], ['Nama file foto', photo?.name]
    ];
    summary.replaceChildren();
    for (const [label, value] of rows) {
      if (!value) continue;
      const row = document.createElement('div');
      row.className = 'summary-row';
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      summary.append(row);
    }
    saveError.hidden = true;
    dialog.showModal();
    siteMotion.openDialog(dialog);
  });

  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.querySelector('.dialog-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => summary.replaceChildren());
  dialog.querySelector('.dialog-confirm').addEventListener('click', () => {
    saveError.hidden = true;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (!Array.isArray(saved)) throw new TypeError('Unexpected booking storage');
      saved.push({ ...schedule, createdAt: new Date().toISOString() });
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      saveError.textContent = 'Browser tidak bisa menyimpan simulasi. Periksa izin penyimpanan, lalu coba lagi.';
      saveError.hidden = false;
      return;
    }
    dialog.close();
    form.reset();
    updateCustomTime();
    renderCalendar();
    status.textContent = 'Jadwal simulasi tersimpan di browser.';
    siteMotion.reveal(status);
  });

  renderCalendar();
  updateCustomTime();
  controls.disabled = false;
  controls.hidden = false;
  form.querySelector('#booking-unavailable').hidden = true;
}
