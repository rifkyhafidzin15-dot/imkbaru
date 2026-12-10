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

const catalog = document.querySelector('.service-catalog-grid');
if (catalog) initializeCatalog(catalog);

function initializeCatalog(grid) {
  const shortcuts = document.querySelectorAll('.service-shortcuts a');
  const cards = [...grid.querySelectorAll('.catalog-card')];
  const selection = document.querySelector('#catalog-selection');
  const count = selection.querySelector('#catalog-selection-count');
  const selectionPrice = selection.querySelector('#catalog-selection-price');
  const checkout = selection.querySelector('#catalog-checkout');
  const checkoutHref = checkout.href;
  const otherSelection = document.querySelector('#catalog-other-selection');
  const otherList = otherSelection.querySelector('ul');
  const selected = readServiceChoices(new URLSearchParams(location.search));
  const restored = new Map(selected);
  const flipSettleTime = 400;
  const tapTolerance = 10;

  const packages = cards.map(card => {
    const option = serviceOptionsByKey.get(card.dataset.package);
    const front = card.querySelector('.catalog-front');
    const back = card.querySelector('.catalog-back');
    const heading = back.querySelector('.catalog-back-title');
    const reveal = card.querySelector('.catalog-reveal');
    const returnButton = back.querySelector('.catalog-return');
    const buttons = card.querySelectorAll('.catalog-package');
    const titleId = card.getAttribute('aria-labelledby');
    let nextFlipAt = 0;
    let nextPreviewAt = 0;
    card.querySelector('.catalog-card-price').textContent = rupiah.format(option.price);
    card.querySelector('.catalog-card-scope').textContent = option.detail;
    card.querySelector('.catalog-card-description').textContent = option.description;

    function flip(showDetails, moveFocus = true) {
      nextFlipAt = performance.now() + flipSettleTime;
      const visible = showDetails ? back : front;
      const covered = showDetails ? front : back;
      visible.inert = false;
      card.classList.toggle('is-flipped', showDetails);
      card.setAttribute('aria-labelledby', showDetails ? heading.id : titleId);
      if (moveFocus) (showDetails ? heading : reveal).focus({ preventScroll: true });
      covered.inert = true;
    }

    function bindFace(control, showDetails) {
      let press;
      const moved = (event, pointer) => Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > tapTolerance;
      control.addEventListener('pointerdown', event => {
        press = { x: event.clientX, y: event.clientY };
      });
      control.addEventListener('pointermove', event => {
        if (press && !press.cancelled && moved(event, press)) press.cancelled = true;
      });
      control.addEventListener('pointercancel', () => {
        press = { cancelled: true };
      });
      control.addEventListener('click', event => {
        const pointer = press;
        press = undefined;
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (event.detail > 1 || performance.now() < Math.max(nextFlipAt, nextPreviewAt)) return;
        if (event.detail && pointer && (pointer.cancelled || moved(event, pointer))) return;
        const alreadyActive = card.classList.contains('is-category-highlighted');
        activateCard(card);
        if (showDetails && !alreadyActive) {
          nextPreviewAt = performance.now() + flipSettleTime;
          return;
        }
        flip(showDetails);
      });
    }

    reveal.hidden = false;
    bindFace(reveal, true);
    bindFace(returnButton, false);
    back.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      flip(false);
    });

    for (const button of buttons) {
      button.hidden = false;
      button.setAttribute('aria-label', `Pilih ${option.item}`);
      button.addEventListener('click', event => {
        if (event.detail > 1 || performance.now() < nextFlipAt) return;
        activateCard(card);
        if (!selected.delete(option.key)) {
          selected.set(option.key, restored.get(option.key) ?? { ...option, quantity: 1 });
        }
        updateSelection();
      });
    }
    function showFront() {
      if (card.classList.contains('is-flipped')) flip(false, false);
    }

    return { card, buttons, option, reveal, showFront };
  });
  const packageKeys = new Set(packages.map(({ option }) => option.key));

  function updateActiveCategory(hash, showPhoto = false) {
    for (const shortcut of shortcuts) {
      if (shortcut.hash === hash) {
        shortcut.setAttribute('aria-current', 'location');
      } else {
        shortcut.removeAttribute('aria-current');
      }
    }
    for (const { card, option, reveal, showFront } of packages) {
      const active = `#${card.id}` === hash;
      card.classList.toggle('is-category-highlighted', active);
      reveal.setAttribute('aria-label', `${active ? 'Lihat isi' : 'Sorot'} ${option.item}`);
      if (!active || showPhoto) showFront();
    }
  }

  function activateCard(card) {
    const hash = `#${card.id}`;
    if (location.hash !== hash) history.pushState(null, '', hash);
    updateActiveCategory(hash);
  }

  for (const shortcut of shortcuts) {
    shortcut.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      updateActiveCategory(shortcut.hash, true);
    });
  }
  window.addEventListener('hashchange', () => updateActiveCategory(location.hash));
  window.addEventListener('popstate', () => updateActiveCategory(location.hash));
  updateActiveCategory(location.hash);

  function updateSelection() {
    for (const { buttons, option } of packages) {
      const picked = selected.get(option.key);
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(Boolean(picked)));
        button.textContent = picked?.quantity > 1 ? `Terpilih ×${picked.quantity}` : picked ? 'Terpilih' : 'Pilih paket';
      }
    }

    const choices = [...selected.values()];
    const otherChoices = choices.filter(option => !packageKeys.has(option.key));
    otherList.replaceChildren();
    for (const option of otherChoices) {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = `${option.item} ×${option.quantity} · ${servicePriceLabel(option)}`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Hapus';
      remove.setAttribute('aria-label', `Hapus ${option.item}`);
      remove.addEventListener('click', () => {
        selected.delete(option.key);
        updateSelection();
        const { card, buttons } = packages[0];
        const firstCardAction = buttons[card.classList.contains('is-flipped') ? 1 : 0];
        (otherList.querySelector('button') ?? (selected.size ? checkout : firstCardAction)).focus();
      });
      row.append(label, remove);
      otherList.append(row);
    }
    otherSelection.hidden = otherChoices.length === 0;

    const { subtotal, pending, valid } = summarizeServicePrices(choices);
    selection.hidden = choices.length === 0;
    count.textContent = otherChoices.length
      ? `${choices.length} pilihan`
      : `${choices.reduce((total, choice) => total + choice.quantity, 0)} paket dipilih`;
    if (!valid) selectionPrice.textContent = choices.length ? 'Periksa jumlah pesanan' : '';
    else if (!pending) selectionPrice.textContent = rupiah.format(subtotal);
    else selectionPrice.textContent = subtotal ? `${rupiah.format(subtotal)} + penawaran` : 'Perlu penawaran';

    const destination = new URL(checkoutHref);
    for (const choice of choices) writeServiceChoice(destination, choice, choice.quantity);
    checkout.href = destination.href;
  }

  updateSelection();
}

const bookingForm = document.querySelector('#booking-form');
if (bookingForm) initializeBooking(bookingForm);

function initializeBookingChoices(form, request) {
  const serviceSelect = form.elements.service;
  const categories = new Map([...serviceSelect.options].map(option => [option.value, option.label]));
  const choices = readServiceChoices(request);
  if (!choices.size) return [];

  const list = form.querySelector('#booking-selection-items');
  const rows = [];
  for (const option of choices.values()) {
    const category = categories.get(option.service) ?? 'Layanan';
    const row = document.createElement('label');
    row.className = 'booking-choice';
    const name = document.createElement('span');
    name.className = 'booking-choice-name';
    const title = document.createElement('strong');
    title.textContent = option.item;
    const kind = document.createElement('small');
    kind.textContent = servicePriceLabel(option);
    const linePrice = document.createElement('small');
    linePrice.className = 'booking-line-price';
    name.append(title, kind);
    if (option.detail) {
      const detail = document.createElement('small');
      detail.textContent = option.detail;
      name.append(detail);
    }
    name.append(linePrice);

    const field = document.createElement('span');
    field.textContent = `Jumlah ${option.unit}`;
    const input = document.createElement('input');
    input.name = 'choiceQuantity';
    input.type = 'number';
    input.min = '1';
    input.step = '1';
    input.defaultValue = option.quantity;
    input.inputMode = 'numeric';
    input.required = true;
    field.append(input);
    row.append(name, field);
    list.append(row);
    rows.push({ ...option, category, input, linePrice });
  }

  serviceSelect.disabled = true;
  form.elements.serviceOption.disabled = true;
  form.elements.quantity.disabled = true;
  form.querySelector('#booking-single-service').hidden = true;
  form.querySelector('#booking-selection').hidden = false;
  return rows;
}

function initializeBookingPricing(form, request, readTransport) {
  const bookingChoices = initializeBookingChoices(form, request);
  const quoteMode = bookingChoices.length === 0 && request.get('custom') === '1';
  const service = form.elements.service;
  const variant = form.elements.serviceOption;
  const quantity = form.elements.quantity;
  const quantityLabel = form.querySelector('#booking-quantity-label');
  const detail = form.querySelector('#booking-option-detail');
  const prices = form.querySelector('#booking-prices');
  const total = form.querySelector('#booking-price-total');
  const transportPrice = form.querySelector('#booking-price-transport');
  const note = form.querySelector('#booking-price-note');
  const addLink = form.querySelector('#booking-add-services');
  const addHref = addLink.href;
  if (quoteMode) {
    form.querySelector('#booking-heading').textContent = 'Minta Penawaran';
    form.querySelector('#booking-option-label').textContent = 'Jenis kebutuhan';
    form.querySelector('.submit-button').textContent = 'Tinjau permintaan';
  }
  const editLink = form.querySelector('#booking-edit-selection');
  const editHref = editLink.href;

  function getChoices() {
    if (bookingChoices.length) return bookingChoices;
    const option = serviceOptionsByKey.get(variant.value);
    return option ? [{ ...option, category: service.selectedOptions[0].label, input: quantity }] : [];
  }

  function updatePrices() {
    const choices = getChoices().map(choice => ({ ...choice, quantity: readServiceQuantity(choice.input) }));
    prices.hidden = choices.length === 0;
    const { subtotal, pending, valid } = summarizeServicePrices(choices);
    const { mode, fee } = readTransport();
    const knownTotal = subtotal + (fee ?? 0);
    if (bookingChoices.length) {
      const editDestination = new URL(editHref);
      for (const choice of choices) {
        writeServiceChoice(editDestination, choice, choice.quantity ?? 1);
        choice.linePrice.textContent = choice.price !== null && choice.quantity > 1 && Number.isSafeInteger(choice.price * choice.quantity)
          ? `Subtotal ${rupiah.format(choice.price * choice.quantity)}` : '';
      }
      editLink.href = editDestination.href;
    } else {
      const option = choices[0];
      quantityLabel.textContent = option ? `Jumlah ${option.unit}` : 'Jumlah';
      detail.textContent = option?.detail ?? '';
      detail.hidden = !detail.textContent;
      if (option) {
        const addDestination = new URL(addHref);
        writeServiceChoice(addDestination, option, option.quantity ?? 1);
        addLink.href = addDestination.href;
      }
    }
    addLink.hidden = bookingChoices.length > 0 || !valid || pending > 0 || subtotal >= minimumServiceTotal;
    if (!valid || !Number.isSafeInteger(knownTotal)) {
      total.textContent = 'Lengkapi jumlah untuk menghitung biaya layanan.';
    } else if (pending || fee === null) {
      const label = pending ? 'Subtotal terhitung' : 'Subtotal layanan';
      total.textContent = knownTotal ? `${label} ${rupiah.format(knownTotal)}` : 'Harga layanan perlu dikonfirmasi';
    } else {
      total.textContent = `Total simulasi ${rupiah.format(knownTotal)}`;
    }
    transportPrice.hidden = fee === null;
    const feeLabel = mode === 'regular' ? 'Ongkir Reguler gratis' : `Ongkir Instan ${rupiah.format(fee ?? 0)}`;
    transportPrice.textContent = valid && subtotal ? `Layanan ${rupiah.format(subtotal)} · ${feeLabel}` : feeLabel;
    if (pending) {
      note.textContent = `${pending} opsi menunggu konfirmasi. Minimum ${rupiah.format(minimumServiceTotal)} dihitung setelah harga lengkap.`;
    } else if (valid && subtotal < minimumServiceTotal) {
      note.textContent = `Minimum ${rupiah.format(minimumServiceTotal)} per kunjungan. Tambahkan layanan senilai ${rupiah.format(minimumServiceTotal - subtotal)}.`;
    } else {
      note.textContent = '';
    }
    note.hidden = !note.textContent;
  }

  function updateServiceOptions() {
    const options = (serviceOptions.get(service.value) ?? []).filter(option =>
      quoteMode ? option.price === null : option.unit === 'paket'
    );
    const placeholder = quoteMode ? 'Pilih jenis kebutuhan' : 'Pilih paket';
    variant.replaceChildren(new Option(options.length ? placeholder : 'Pilih jenis layanan dahulu', ''));
    for (const option of options) {
      variant.add(new Option(quoteMode ? option.item : `${option.item} · ${rupiah.format(option.price)}`, option.key));
    }
    variant.disabled = !options.length;
    if (options.length === 1) variant.value = options[0].key;
    updatePrices();
  }

  if (bookingChoices.length) {
    for (const { input } of bookingChoices) input.addEventListener('input', updatePrices);
    updatePrices();
  } else {
    const requestedService = request.get('service');
    if ([...service.options].some(option => option.value === requestedService)) service.value = requestedService;
    service.addEventListener('change', updateServiceOptions);
    variant.addEventListener('change', updatePrices);
    quantity.addEventListener('input', updatePrices);
    updateServiceOptions();
  }

  return {
    getChoices,
    updatePrices,
    afterReset: bookingChoices.length ? updatePrices : updateServiceOptions
  };
}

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
  const operatingStatus = form.querySelector('#booking-operating-status');
  const scheduleSelection = form.querySelector('#booking-schedule-selection');
  const regularEstimate = form.querySelector('#booking-regular-estimate');
  const paymentOptions = form.elements.paymentMethod;
  const paymentError = form.querySelector('#booking-payment-error');
  const paymentLabels = { qris: 'QRIS', bca: 'Transfer bank BCA', gopay: 'GoPay', cod: 'COD' };
  const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' });
  const visitDateFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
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
  let firstAvailable = jakartaFormatter.format(new Date());
  let cursor = new Date(firstAvailable + 'T12:00:00');
  cursor.setDate(1);
  let regularRegion = '';
  let scheduleArea = '';
  let scheduleMode = '';
  let regularBookings = [];
  let firstTime = '';
  let schedule;

  function readBookings() {
    try {
      const records = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      return Array.isArray(records) ? records : [];
    } catch {
      return [];
    }
  }

  function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function serviceDateAvailable(date, earliest = firstAvailable) {
    const day = new Date(`${date}T12:00:00`).getDay();
    return Boolean(date && date >= earliest && Number.isInteger(day) && day !== 0);
  }

  function slotsOn(date) {
    return scheduleMode === 'regular' ? regularSlots(regularBookings, regularRegion, date) : [];
  }

  function scheduleDateAvailable(date) {
    return serviceDateAvailable(date) && slotsOn(date).length < regularDailyCapacity;
  }

  function earliestTimeOn(date) {
    return date === firstAvailable ? firstTime : visitTime(visitOpens);
  }

  function scheduleTimeAvailable(date, time) {
    return Boolean(time && time >= earliestTimeOn(date) && time < visitTime(visitCloses) && !slotsOn(date).includes(time));
  }

  function updateTimeOptions() {
    const dateValid = scheduleDateAvailable(dateInput.value);
    for (const input of timeInputs) {
      input.disabled = !dateValid || (input.value !== 'custom' && !scheduleTimeAvailable(dateInput.value, input.value));
    }
    updateCustomTime();
  }

  function updateSelectedDate() {
    for (const button of days.querySelectorAll('button')) {
      const selected = button.dataset.date === dateInput.value;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('selected', selected);
    }
  }

  function renderCalendar() {
    dateInput.min = firstAvailable;
    prev.disabled = dateKey(cursor).slice(0, 7) <= firstAvailable.slice(0, 7);
    calendarLabel.textContent = monthFormatter.format(cursor);
    const month = document.createDocumentFragment();
    const today = jakartaFormatter.format(new Date());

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
      if (button.dataset.date === today) button.setAttribute('aria-current', 'date');
      button.disabled = !scheduleDateAvailable(button.dataset.date);
      month.append(button);
    }

    const focusedDate = days.contains(document.activeElement) ? document.activeElement.dataset.date : '';
    days.replaceChildren(month);
    updateSelectedDate();
    updateTimeOptions();
    if (focusedDate) {
      const focusedButton = days.querySelector(`button[data-date="${focusedDate}"]:not(:disabled)`);
      (focusedButton ?? days.querySelector('button:not(:disabled)') ?? next).focus({ preventScroll: true });
    }
  }

  days.addEventListener('click', event => {
    const button = event.target.closest('button[data-date]');
    if (button) {
      dateInput.value = button.dataset.date;
      updateSelectedDate();
      updateTimeOptions();
      updateEstimates();
      siteMotion.confirmSelection(button);
    }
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
    const custom = timeInputs.some(input => !input.disabled && input.checked && input.value === 'custom');
    customTimeInput.disabled = !custom;
    siteMotion.toggleField(customTimeField, custom);
  }

  function readCustomTime() {
    const match = customTimeInput.value.trim().match(/^([0-9]{1,2})[.:]?([0-5][0-9])$/);
    return match ? `${match[1].padStart(2, '0')}.${match[2]}` : '';
  }

  function readPreferredVisit() {
    const date = dateInput.value;
    const selected = timeInputs.find(input => input.checked && !input.disabled)?.value;
    const time = selected === 'custom' ? readCustomTime() : selected;
    return scheduleDateAvailable(date) && scheduleTimeAvailable(date, time) ? { date, time } : null;
  }

  customTimeInput.addEventListener('blur', () => {
    const time = readCustomTime();
    if (time) customTimeInput.value = time;
  });
  customTimeInput.addEventListener('input', updateEstimates);
  for (const input of timeInputs) {
    input.addEventListener('change', () => {
      updateCustomTime();
      updateEstimates();
    });
  }
  form.addEventListener('change', event => {
    if (event.target.matches('input:is([name="time"], [name="paymentMethod"])')) {
      siteMotion.confirmSelection(event.target.nextElementSibling);
    }
    if (event.target.name === 'paymentMethod') paymentError.hidden = true;
  });
  form.addEventListener('reset', () => { paymentError.hidden = true; });

  const transport = initializeBookingTransport(form, updateVisit);
  const pricing = initializeBookingPricing(form, new URLSearchParams(location.search), transport.read);

  function refreshSchedule() {
    const { mode, region, area } = transport.read();
    scheduleMode = mode;
    scheduleArea = area;
    regularRegion = region;
    regularBookings = mode === 'regular' ? readBookings() : [];
    const regularPlan = mode === 'regular' ? regularDeparture(region, regularBookings) : null;
    const priority = nextDeparture(0);
    firstAvailable = regularPlan?.date ?? priority.date;
    firstTime = regularPlan?.from ?? visitTime(priority.minute);
    if (dateKey(cursor).slice(0, 7) < firstAvailable.slice(0, 7)) {
      cursor = new Date(`${firstAvailable}T12:00:00`);
      cursor.setDate(1);
    }
    renderCalendar();
  }

  function updateOperatingStatus() {
    const open = nextDeparture(0).immediate;
    const state = open ? 'open' : 'closed';
    if (operatingStatus.dataset.state === state) return;
    operatingStatus.dataset.state = state;
    operatingStatus.textContent = open ? 'Sedang buka' : 'Sedang tutup';
  }

  function updateEstimates() {
    const selectedDate = dateInput.value;
    const preferred = readPreferredVisit();
    transport.refresh(preferred);
    const { region, duration } = transport.read();
    regularEstimate.hidden = scheduleMode !== 'regular' || !region || !preferred;
    if (!regularEstimate.hidden) {
      const date = visitDateFormatter.format(new Date(`${preferred.date}T12:00:00`));
      const travel = duration ? ` · perjalanan ${travelDurationLabel(duration)}` : '';
      const message = `Berangkat ${date}, pukul ${preferred.time} WIB${travel}.`;
      if (regularEstimate.textContent !== message) regularEstimate.textContent = message;
    }
    let scheduleMessage = '';
    if (selectedDate && !scheduleDateAvailable(selectedDate)) {
      scheduleMessage = 'Tanggal ini sudah tidak tersedia. Pilih tanggal lain.';
    } else if (preferred) {
      const date = visitDateFormatter.format(new Date(`${preferred.date}T12:00:00`));
      scheduleMessage = `Jadwal pilihan Anda: ${date}, pukul ${preferred.time} WIB.`;
    }
    scheduleSelection.hidden = !scheduleMessage;
    if (scheduleSelection.textContent !== scheduleMessage) scheduleSelection.textContent = scheduleMessage;
  }

  function updateVisit(event) {
    const { mode, area } = transport.read();
    if (!event || mode !== scheduleMode || area !== scheduleArea) refreshSchedule();
    updateEstimates();
    pricing.updatePrices();
  }

  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) updateVisit();
  });
  function refreshBookingClock() {
    updateOperatingStatus();
    refreshSchedule();
    updateEstimates();
  }

  window.addEventListener('focus', refreshBookingClock);
  window.setInterval(refreshBookingClock, 60000);

  function clearSchedule() {
    dateInput.value = '';
    for (const input of timeInputs) input.checked = false;
    customTimeInput.value = '';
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
    const variant = form.elements.serviceOption;
    const notes = form.elements.notes.value.trim();
    const choices = pricing.getChoices().map(choice => ({ ...choice, quantity: readServiceQuantity(choice.input) }));
    const required = [[name, 'nama'], [phone, 'nomor WhatsApp'], [address, 'alamat']];
    if (!service.disabled) required.push([service, 'jenis layanan'], [variant, 'opsi layanan']);
    required.push(...choices.map(({ item, input }) => [input, `jumlah untuk ${item}`]));
    const missing = required.find(([field]) => !field.value.trim());
    if (missing) return showError(`Lengkapi ${missing[1]}.`, missing[0]);

    const invalidQuantity = choices.find(choice => choice.quantity === null);
    if (invalidQuantity) {
      return showError(`Masukkan jumlah untuk ${invalidQuantity.item} sebagai bilangan bulat minimal 1.`, invalidQuantity.input);
    }
    const { subtotal, pending, valid } = summarizeServicePrices(choices);
    if (!valid) return showError('Periksa kembali jumlah layanan.', choices[0]?.input ?? variant);
    if (!pending && subtotal < minimumServiceTotal) {
      const edit = service.disabled ? form.querySelector('#booking-edit-selection') : variant;
      return showError(`Minimum layanan ${rupiah.format(minimumServiceTotal)} per kunjungan. Tambahkan layanan atau ubah jumlah sesuai kebutuhan.`, edit);
    }

    const digits = phone.value.trim().replace(/[^0-9]/g, '');
    if (!/^\+?[0-9 ()-]+$/.test(phone.value.trim()) || digits.length < 10 || digits.length > 15) {
      return showError('Masukkan nomor WhatsApp yang berisi 10 sampai 15 digit.', phone);
    }

    const ride = transport.read();
    if (!ride.region) return showError('Cantumkan kota atau kecamatan di Jabodetabek pada kolom Alamat Service.', address);
    const instant = ride.mode === 'instant';
    refreshSchedule();
    updateEstimates();
    const preferred = readPreferredVisit();
    if (!preferred) {
      if (!scheduleDateAvailable(dateInput.value)) {
        return showError('Pilih tanggal kunjungan yang tersedia.', days.querySelector('button:not(:disabled)') ?? next);
      }
      if (timeInputs.some(input => input.checked && input.value === 'custom')) {
        const message = readCustomTime() ? 'Jam ini tidak tersedia. Pilih jam lain.' : 'Masukkan jam keberangkatan, misalnya 18.30.';
        return showError(message, customTimeInput);
      }
      return showError('Pilih jam keberangkatan teknisi.', timeInputs.find(input => !input.disabled) ?? next);
    }
    if (instant && ride.distanceKm === null) {
      return showError('Perkiraan tiba Instan perlu dikonfirmasi untuk wilayah ini. Pilih Reguler untuk melanjutkan simulasi.', form.elements.transport[0]);
    }
    const { date: visitDate, time: departureTime } = preferred;
    const arrival = instant ? arrivalAfterDeparture(ride.distanceKm, visitDate, departureTime) : null;
    const arrivalTime = arrival ? `${arrival.from}–${arrival.to}` : '';
    const knownTotal = subtotal + ride.fee;
    if (!Number.isSafeInteger(knownTotal)) return showError('Periksa kembali jumlah layanan atau jarak Instan.', choices[0]?.input ?? variant);

    const photo = photoInput.files[0];
    if (photo && !photo.type.startsWith('image/')) {
      return showError('Pilih file gambar untuk foto kondisi.', photoInput);
    }

    const paymentMethod = paymentOptions.value;
    if (!Object.hasOwn(paymentLabels, paymentMethod)) {
      paymentError.textContent = 'Pilih satu metode pembayaran.';
      paymentError.hidden = false;
      paymentOptions[0].focus();
      return;
    }
    const paymentLabel = paymentLabels[paymentMethod];
    schedule = {
      date: visitDate, time: arrivalTime || departureTime, departureTime, paymentMethod,
      transport: { mode: ride.mode, region: ride.region, area: ride.area, distanceKm: ride.distanceKm, fee: ride.fee }
    };
    schedule.services = choices.map(({ key, service, item, quantity, price }) => ({ key, service, item, quantity, unitPrice: price }));
    if (!service.disabled) schedule.service = service.value;
    schedule.serviceSubtotal = subtotal;
    schedule.knownTotal = knownTotal;
    schedule.pricePending = pending > 0;
    const services = choices.map(({ item, category, quantity, unit, price }) => [
      category, `${item} (${quantity} ${unit}) · ${price === null ? 'Perlu konfirmasi harga' : rupiah.format(price * quantity)}`
    ]);
    const rows = [
      ['Nama', name.value.trim()], ['Nomor WhatsApp', phone.value.trim()],
      ['Alamat', address.value.trim()], ['Wilayah tujuan', ride.area], ...services,
      ['Biaya layanan', !pending || subtotal ? rupiah.format(subtotal) : ''],
      ['Konfirmasi harga', pending ? `${pending} opsi masih perlu dikonfirmasi` : ''],
      ['Transportasi', instant ? 'Instan · keberangkatan prioritas' : 'Reguler · gratis ongkir'],
      ['Perkiraan jarak dari Margonda', instant ? `±${ride.distanceKm.toLocaleString('id-ID')} km` : ''],
      ['Perkiraan durasi perjalanan', ride.duration ? travelDurationLabel(ride.duration) : ''],
      ['Ongkir', instant ? rupiah.format(ride.fee) : 'Gratis (Rp0)'],
      [pending ? 'Subtotal terhitung' : 'Total simulasi', !pending || knownTotal ? rupiah.format(knownTotal) : ''],
      ['Tanggal kunjungan', dateFormatter.format(new Date(`${visitDate}T12:00:00`))],
      ['Keberangkatan teknisi (WIB)', departureTime],
      ['Perkiraan tiba (WIB)', arrivalTime],
      ['Metode pembayaran', paymentLabel], ['Catatan', notes], ['Nama file foto', photo?.name]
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
      const { mode, region } = schedule.transport;
      const priority = nextDeparture(0);
      const earliest = mode === 'regular'
        ? regularDeparture(region, saved)
        : { date: priority.date, from: visitTime(priority.minute) };
      const reserved = mode === 'regular' ? regularSlots(saved, region, schedule.date) : [];
      if (!serviceDateAvailable(schedule.date, earliest.date)
          || (schedule.date === earliest.date && schedule.departureTime < earliest.from)
          || reserved.length >= regularDailyCapacity || reserved.includes(schedule.departureTime)) {
        saveError.textContent = 'Jadwal ini sudah tidak tersedia. Pilih tanggal atau jam lain.';
        saveError.hidden = false;
        updateVisit();
        return;
      }
      saved.push({ ...schedule, createdAt: new Date().toISOString() });
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      saveError.textContent = 'Browser tidak bisa menyimpan simulasi. Periksa izin penyimpanan, lalu coba lagi.';
      saveError.hidden = false;
      return;
    }
    dialog.close();
    form.reset();
    clearSchedule();
    pricing.afterReset();
    updateVisit();
    status.textContent = 'Jadwal simulasi tersimpan di browser.';
    siteMotion.reveal(status);
  });

  controls.disabled = false;
  updateOperatingStatus();
  updateVisit();
  controls.hidden = false;
  form.querySelector('#booking-unavailable').hidden = true;
}
