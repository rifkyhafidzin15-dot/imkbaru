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

function serviceDraftKey(quoteMode) {
  return quoteMode ? 'textilecare-quote-draft' : 'textilecare-booking-draft';
}

function readSessionDraft(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionDraft(key, draft) {
  try {
    sessionStorage.setItem(key, draft);
    return true;
  } catch {
    return false;
  }
}

function shouldRestoreServiceDraft(request) {
  const navigationType = performance.getEntriesByType('navigation')[0]?.type;
  return navigationType === 'back_forward' || navigationType === 'reload' ||
    (!request.has('scope') && !request.has('service'));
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
  const request = new URLSearchParams(location.search);
  const quoteMode = request.get('custom') === '1';
  const draftKey = serviceDraftKey(quoteMode);
  if (quoteMode) {
    document.querySelector('.site-nav a[href="kontak.html"]').href = 'kontak.html?custom=1#pesan';
  }
  let savedDraft = shouldRestoreServiceDraft(request) ? readSessionDraft(draftKey) : null;
  let selected = readServiceChoices(savedDraft === null ? request : new URLSearchParams(savedDraft));
  const restored = new Map(selected);
  const quantityTemplate = document.querySelector('#catalog-quantity-template');

  const packages = cards.map(card => {
    const option = serviceOptionsByKey.get(card.dataset.package);
    const visual = card.querySelector('.catalog-visual');
    const media = card.querySelector('.catalog-media');
    const details = card.querySelector('.catalog-details');
    const header = card.querySelector('.catalog-card-header');
    const reveal = card.querySelector('.catalog-reveal');
    const toggleText = reveal.querySelector('.catalog-toggle-text');
    const toggleIcon = reveal.querySelector('.catalog-toggle-icon');
    const button = card.querySelector('.catalog-package');
    card.querySelector('.catalog-card-price').textContent = rupiah.format(option.price);
    card.querySelector('.catalog-card-scope').textContent = option.detail;
    card.querySelector('.catalog-card-description').textContent = option.description;

    function showDetail(open) {
      card.classList.toggle('has-details', open);
      reveal.setAttribute('aria-expanded', String(open));
      reveal.setAttribute('aria-label', `${open ? 'Tutup detail' : 'Lihat detail'} ${option.item}`);
      toggleText.textContent = open ? 'Tutup' : 'Detail';
      toggleIcon.textContent = open ? '−' : '+';
      media.inert = open;
      details.inert = !open;
      if (open) {
        reveal.setAttribute('aria-describedby', details.id);
        activateCard(card);
      } else {
        reveal.removeAttribute('aria-describedby');
      }
    }

    function toggleDetail() {
      showDetail(!card.classList.contains('has-details'));
    }

    reveal.hidden = false;
    showDetail(false);
    reveal.addEventListener('click', toggleDetail);
    header.addEventListener('click', event => {
      if (event.target.closest('button')) return;
      toggleDetail();
      reveal.focus({ preventScroll: true });
    });
    visual.addEventListener('click', () => {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && visual.contains(selection.anchorNode)) return;
      if (!card.classList.contains('has-details') && !card.classList.contains('is-category-highlighted')) {
        activateCard(card);
        return;
      }
      toggleDetail();
      reveal.focus({ preventScroll: true });
    });
    card.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || reveal.getAttribute('aria-expanded') !== 'true') return;
      event.preventDefault();
      showDetail(false);
      reveal.focus({ preventScroll: true });
    });

    const stepper = quantityTemplate.content.firstElementChild.cloneNode(true);
    const minus = stepper.querySelector('.catalog-decrease');
    const plus = stepper.querySelector('.catalog-increase');
    const value = stepper.querySelector('.catalog-quantity-value');
    stepper.setAttribute('aria-label', `Jumlah ${option.item}`);
    plus.setAttribute('aria-label', `Tambah satu ${option.item}`);
    button.after(stepper);
    button.setAttribute('aria-label', `Pilih ${option.item}`);
    button.addEventListener('click', event => {
      if (event.detail > 1) return;
      activateCard(card);
      const wasFocused = document.activeElement === button;
      selected.set(option.key, restored.get(option.key) ?? { ...option, quantity: 1 });
      updateSelection();
      if (wasFocused) (plus.disabled ? minus : plus).focus();
    });

    minus.addEventListener('click', () => {
      const picked = selected.get(option.key);
      if (!picked) return;
      if (picked.quantity === 1) {
        const wasFocused = document.activeElement === minus;
        selected.delete(option.key);
        updateSelection();
        if (wasFocused) button.focus();
      } else {
        changeQuantity(picked, -1);
      }
    });
    plus.addEventListener('click', () => {
      const wasFocused = document.activeElement === plus;
      changeQuantity(selected.get(option.key), 1);
      if (plus.disabled && wasFocused) minus.focus();
    });
    return { card, option, button, stepper, minus, plus, value };
  });
  const packageKeys = new Set(packages.map(({ option }) => option.key));

  function updateActiveCategory(hash) {
    for (const shortcut of shortcuts) {
      if (shortcut.hash === hash) {
        shortcut.setAttribute('aria-current', 'location');
      } else {
        shortcut.removeAttribute('aria-current');
      }
    }
    for (const { card } of packages) {
      card.classList.toggle('is-category-highlighted', `#${card.id}` === hash);
    }
  }

  function activateCard(card) {
    const hash = `#${card.id}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
    updateActiveCategory(hash);
  }

  for (const shortcut of shortcuts) {
    shortcut.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      updateActiveCategory(shortcut.hash);
    });
  }
  window.addEventListener('hashchange', () => updateActiveCategory(location.hash));
  window.addEventListener('popstate', () => updateActiveCategory(location.hash));
  updateActiveCategory(location.hash);

  function changeQuantity(option, change) {
    if (!option || !Number.isSafeInteger(option.quantity + change)) return;
    const choice = { ...option, quantity: option.quantity + change };
    selected.set(option.key, choice);
    restored.set(option.key, choice);
    updateSelection();
  }

  function updateSelection() {
    for (const { card, button, stepper, minus, plus, value, option } of packages) {
      const picked = selected.get(option.key);
      card.classList.toggle('is-selected', Boolean(picked));
      button.hidden = Boolean(picked);
      stepper.hidden = !picked;
      if (picked) {
        value.textContent = picked.quantity;
        minus.setAttribute('aria-label', picked.quantity === 1 ? `Hapus ${option.item}` : `Kurangi satu ${option.item}`);
        plus.disabled = picked.quantity >= Number.MAX_SAFE_INTEGER;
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
        (otherList.querySelector('button') ?? (selected.size ? checkout : packages[0].button)).focus();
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
    const draft = destination.searchParams.toString();
    if (draft !== savedDraft && writeSessionDraft(draftKey, draft)) savedDraft = draft;
    if (quoteMode) destination.searchParams.set('custom', '1');
    checkout.href = destination.href;
  }

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const draft = readSessionDraft(draftKey);
    if (draft === null || draft === savedDraft) return;
    savedDraft = draft;
    selected = readServiceChoices(new URLSearchParams(draft));
    for (const [key, option] of selected) restored.set(key, option);
    updateSelection();
  });
  updateSelection();
}

const bookingForm = document.querySelector('#booking-form');
if (bookingForm) initializeBooking(bookingForm);

function initializeBookingPricing(form, request, onServiceChange) {
  const requestedChoices = readServiceChoices(request);
  const quoteMode = request.get('custom') === '1';
  const draftKey = serviceDraftKey(quoteMode);
  let savedDraft = shouldRestoreServiceDraft(request) ? readSessionDraft(draftKey) : null;
  const initialChoices = savedDraft === null ? requestedChoices : readServiceChoices(new URLSearchParams(savedDraft));
  const requestedService = savedDraft === null ? request.get('service') : undefined;
  const categories = [...serviceOptions.keys()]
    .filter(service => !quoteMode || serviceOptions.get(service).some(option => option.price === null));
  const standardPackages = new Map(categories.map(category => [
    category, serviceOptions.get(category).find(option => option.unit === 'paket')
  ]));
  const list = form.querySelector('#booking-selection-items');
  const template = form.querySelector('#booking-service-row');
  const addButton = form.querySelector('#booking-add-service');
  const catalogLink = form.querySelector('#booking-open-catalog');
  const catalogHref = catalogLink.href;
  const prices = form.querySelector('#booking-prices');
  const total = form.querySelector('#booking-price-total');
  const priceBreakdown = form.querySelector('#booking-price-breakdown');
  const priceItems = form.querySelector('#booking-price-items');
  const priceItem = form.querySelector('#booking-price-item');
  const servicePrice = form.querySelector('#booking-price-services');
  const note = form.querySelector('#booking-price-note');
  const rows = [];
  let priceItemsKey;

  if (quoteMode) {
    form.querySelector('#booking-heading').textContent = 'Minta Penawaran';
  }

  function getChoices() {
    return rows.flatMap(({ service, variant, input }) => {
      const option = serviceOptionsByKey.get(variant.value);
      return option ? [{ ...option, category: service.selectedOptions[0].label, input }] : [];
    });
  }

  function updatePrices() {
    const choices = getChoices().map(choice => ({ ...choice, quantity: readServiceQuantity(choice.input) }));
    const selected = new Set(choices.map(choice => choice.key));
    const catalogDestination = new URL(catalogHref);
    for (const choice of choices) writeServiceChoice(catalogDestination, choice, choice.quantity ?? 1);
    const draft = catalogDestination.searchParams.toString();
    if (draft !== savedDraft && writeSessionDraft(draftKey, draft)) savedDraft = draft;
    if (quoteMode) catalogDestination.searchParams.set('custom', '1');
    catalogLink.href = catalogDestination.href;

    for (const [index, { row, service, variant, remove }] of rows.entries()) {
      row.setAttribute('aria-label', `Pilihan layanan ${index + 1}`);
      remove.hidden = rows.length === 1;
      remove.setAttribute('aria-label', `Hapus layanan ${service.value ? service.selectedOptions[0].label : index + 1}`);
      if (!quoteMode) {
        for (const option of service.options) {
          option.disabled = option.value !== service.value && selected.has(standardPackages.get(option.value)?.key);
        }
      }
      for (const option of variant.options) {
        option.disabled = option.value !== variant.value && selected.has(option.value);
      }
    }

    prices.hidden = choices.length === 0;
    const { subtotal, pending, valid } = summarizeServicePrices(choices);
    if (!valid) {
      total.textContent = 'Lengkapi jumlah untuk menghitung biaya layanan.';
    } else if (pending) {
      total.textContent = subtotal ? `Subtotal terhitung ${rupiah.format(subtotal)}` : 'Harga layanan perlu dikonfirmasi';
    } else {
      total.textContent = `Total ${rupiah.format(subtotal)}`;
    }
    priceBreakdown.hidden = !valid;
    if (priceBreakdown.hidden) priceBreakdown.open = false;
    const nextItemsKey = JSON.stringify(choices.map(({ key, quantity }) => [key, quantity]));
    if (valid && nextItemsKey !== priceItemsKey) {
      priceItemsKey = nextItemsKey;
      priceItems.replaceChildren(...choices.map(({ item, unit, price, quantity }) => {
        const line = priceItem.content.firstElementChild.cloneNode(true);
        line.querySelector('.price-item-name').textContent = item;
        line.querySelector('.price-item-unit').textContent = price === null
          ? `${quantity} ${unit}` : `${quantity} ${unit} × ${rupiah.format(price)}`;
        line.querySelector('.price-item-total').textContent = price === null
          ? 'Perlu konfirmasi' : rupiah.format(price * quantity);
        return line;
      }));
    }
    servicePrice.textContent = pending && !subtotal ? 'Menunggu konfirmasi' : rupiah.format(subtotal);
    if (pending) {
      note.textContent = subtotal ? `${pending} opsi menunggu konfirmasi harga.` : '';
    } else if (valid && subtotal < minimumServiceTotal) {
      note.textContent = `Minimum layanan ${rupiah.format(minimumServiceTotal)} per kunjungan.`;
    } else {
      note.textContent = '';
    }
    note.hidden = !note.textContent;
  }

  function addRow(initialChoice, preset = initialChoice?.service) {
    const row = template.content.firstElementChild.cloneNode(true);
    const service = row.querySelector('[name="service"]');
    const variant = row.querySelector('[name="serviceOption"]');
    const variantField = row.querySelector('.booking-option-field');
    const input = row.querySelector('[name="quantity"]');
    const quantityLabel = row.querySelector('.booking-quantity-label');
    const optionPrice = row.querySelector('.booking-option-price');
    const remove = row.querySelector('.booking-remove-service');
    const packageLabel = quoteMode ? 'Jenis kebutuhan' : 'Opsi layanan';
    if (quoteMode) {
      row.querySelector('.booking-service-label').textContent = 'Jenis layanan';
      service.options[0].textContent = 'Pilih layanan';
    }
    row.querySelector('.booking-option-label').textContent = packageLabel;
    for (const category of categories) {
      service.add(new Option(category === 'Tirai' ? 'Gorden' : category, category));
    }
    if (categories.includes(preset)) service.value = preset;

    function updatePackage() {
      const option = serviceOptionsByKey.get(variant.value);
      input.disabled = !option;
      quantityLabel.textContent = option ? `Jumlah ${option.unit}` : 'Jumlah';
      const price = option?.price;
      optionPrice.textContent = price == null ? '' : rupiah.format(price);
      optionPrice.hidden = price == null;
    }

    function updateOptions(preferredKey) {
      const options = (serviceOptions.get(service.value) ?? []).filter(option =>
        option.key === initialChoice?.key || (quoteMode ? option.price === null : option.unit === 'paket')
      );
      variantField.hidden = quoteMode ? options.length === 0 : options.length <= 1;
      variant.replaceChildren(new Option(options.length ? `Pilih ${packageLabel.toLowerCase()}` : 'Pilih jenis layanan', ''));
      for (const option of options) {
        const label = !quoteMode && option.unit === 'paket' ? option.item.replace(/^Paket /, '') : option.item;
        variant.add(new Option(label, option.key));
      }
      variant.disabled = options.length === 0;
      if (preferredKey) {
        variant.value = preferredKey;
      } else if (options.length === 1 && !rows.some(choice => choice.variant.value === options[0].key)) {
        variant.value = options[0].key;
      }
      updatePackage();
    }

    service.addEventListener('change', () => {
      input.value = '1';
      updateOptions();
      onServiceChange();
    });
    variant.addEventListener('change', () => {
      updatePackage();
      onServiceChange();
    });
    input.addEventListener('input', onServiceChange);
    const entry = { row, service, variant, input, remove };
    remove.addEventListener('click', () => {
      if (rows.length === 1) return;
      const index = rows.indexOf(entry);
      rows.splice(index, 1);
      row.remove();
      onServiceChange();
      (rows[index]?.service ?? addButton).focus();
    });

    input.value = initialChoice?.quantity ?? 1;
    updateOptions(initialChoice?.key);
    rows.push(entry);
    list.append(row);
    return service;
  }

  function replaceChoices(choices, preset) {
    list.replaceChildren();
    rows.length = 0;
    if (choices.size) {
      for (const choice of choices.values()) addRow(choice);
    } else {
      addRow(undefined, preset);
    }
    updatePrices();
  }

  addButton.addEventListener('click', () => {
    addRow().focus();
    onServiceChange();
  });
  replaceChoices(initialChoices, requestedService);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const draft = readSessionDraft(draftKey);
    if (draft === null || draft === savedDraft) return;
    savedDraft = draft;
    replaceChoices(readServiceChoices(new URLSearchParams(draft)));
    onServiceChange();
  });

  function missingField() {
    for (const { row, service, variant, input } of rows) {
      if (!service.value) return [service, quoteMode ? 'jenis layanan' : 'paket layanan'];
      if (!variant.value) {
        const hiddenOption = row.querySelector('.booking-option-field').hidden;
        return hiddenOption ? [service, 'paket layanan lain'] : [variant, 'opsi layanan'];
      }
      if (!input.value.trim()) return [input, `jumlah untuk ${serviceOptionsByKey.get(variant.value).item}`];
    }
    return null;
  }

  return { getChoices, missingField, updatePrices, afterReset: () => replaceChoices(new Map()) };
}

function initializeBooking(form) {
  const controls = form.querySelector('#booking-fields');
  const contactDraftKey = 'textilecare-booking-contact-draft';
  const contactFields = ['name', 'phone', 'address'].map(name => form.elements.namedItem(name));

  function saveContactDraft() {
    const draft = new URLSearchParams();
    for (const field of contactFields) {
      if (field.value) draft.set(field.name, field.value);
    }
    writeSessionDraft(contactDraftKey, draft.toString());
  }

  function restoreContactDraft() {
    const saved = readSessionDraft(contactDraftKey);
    if (saved === null) return;
    const draft = new URLSearchParams(saved);
    for (const field of contactFields) field.value = draft.get(field.name) ?? '';
  }

  restoreContactDraft();
  for (const field of contactFields) {
    field.addEventListener('input', saveContactDraft);
    field.addEventListener('change', saveContactDraft);
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      restoreContactDraft();
      updateVisit();
    }
  });
  const dateInput = form.elements.date;
  const photoInput = form.elements.photo;
  const datePicker = form.querySelector('.date-picker');
  const timeFieldset = form.querySelector('.schedule-times');
  const timeOptions = form.querySelector('#booking-time-options');
  const timeTemplate = form.querySelector('#booking-time-option');
  const selectedDate = form.querySelector('#booking-selected-date');
  const scheduleSetup = form.querySelector('#booking-schedule-setup');
  const dateGuidance = form.querySelector('#booking-date-guidance');
  const scheduleNote = form.querySelector('#booking-schedule-note');
  const scheduleConfirmation = scheduleNote.textContent;
  const prev = form.querySelector('#prev-month');
  const next = form.querySelector('#next-month');
  const days = form.querySelector('#calendar-days');
  const calendarLabel = form.querySelector('#calendar-label');
  const operatingStatus = form.querySelector('#booking-operating-status');
  const paymentOptions = form.elements.paymentMethod;
  const paymentError = form.querySelector('#booking-payment-error');
  const paymentLabels = { qris: 'QRIS', bca: 'Transfer bank BCA', gopay: 'GoPay', cod: 'COD' };
  const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' });
  const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
  const jakartaFormatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const formError = form.querySelector('#form-error');
  let errorControl;
  const status = form.querySelector('#booking-status');
  const dialog = document.querySelector('#booking-dialog');
  const summary = dialog.querySelector('#booking-summary');
  const saveError = dialog.querySelector('#booking-save-error');
  const whatsapp = dialog.querySelector('.dialog-whatsapp');
  const whatsappBase = document.querySelector('.site-footer-whatsapp').href;
  const storageKey = 'textilecare-bookings';
  let firstAvailable = jakartaFormatter.format(new Date());
  let cursor = new Date(firstAvailable + 'T12:00:00');
  cursor.setDate(1);
  let visitPlan;
  let contextKey;
  let timesKey;
  let schedule;

  function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function scheduleDateAvailable(date) {
    return !datePicker.disabled && date >= firstAvailable && isServiceDay(date);
  }

  function updateTimeOptions() {
    const date = dateInput.value;
    timeFieldset.hidden = !scheduleDateAvailable(date);
    timeFieldset.disabled = timeFieldset.hidden;
    if (timeFieldset.hidden) {
      timeOptions.replaceChildren();
      timesKey = '';
      return;
    }
    const dateLabel = dateFormatter.format(new Date(`${date}T12:00:00`));
    if (selectedDate.textContent !== dateLabel) selectedDate.textContent = dateLabel;

    const choices = visitPlan.windowsOn(date);
    const key = `${date}:${choices[0]?.start ?? ''}`;
    if (timesKey === key) return;
    timesKey = key;

    const checked = timeOptions.querySelector(':checked');
    const focused = timeOptions.contains(document.activeElement) ? document.activeElement.value : '';
    const list = document.createDocumentFragment();
    for (const { start, end } of choices) {
      const label = timeTemplate.content.firstElementChild.cloneNode(true);
      const input = label.querySelector('input');
      input.value = start;
      input.checked = checked?.value === start;
      label.querySelector('.visit-slot-time').textContent = `${start}–${end}`;
      list.append(label);
    }
    if (errorControl && timeOptions.contains(errorControl)) clearFormError();
    timeOptions.replaceChildren(list);
    if (focused) {
      const input = [...timeOptions.querySelectorAll('input')].find(option => option.value === focused);
      (input ?? timeOptions.querySelector('input')).focus({ preventScroll: true });
    }
    if (checked && !choices.some(({ start }) => start === checked.value)) {
      scheduleNote.textContent = 'Rentang yang dipilih sudah tidak tersedia. Pilih rentang lain.';
    }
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
    if (button && scheduleDateAvailable(button.dataset.date)) {
      if (errorControl?.closest('.date-picker')) clearFormError();
      const previousTime = timeOptions.querySelector(':checked');
      if (button.dataset.date !== dateInput.value) {
        if (previousTime) previousTime.checked = false;
        scheduleNote.textContent = scheduleConfirmation;
      }
      dateInput.value = button.dataset.date;
      updateSelectedDate();
      updateTimeOptions();
      updateVisitDetails();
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

  function readRequestedVisit() {
    const date = dateInput.value;
    const selected = timeOptions.querySelector(':checked')?.value;
    const arrivalWindow = scheduleDateAvailable(date) ? visitPlan.windowsOn(date).find(({ start }) => start === selected) : undefined;
    return { date, arrivalWindow };
  }

  timeOptions.addEventListener('change', () => {
    scheduleNote.textContent = scheduleConfirmation;
  });
  form.addEventListener('change', event => {
    if (event.target.matches('input:is([name="time"], [name="paymentMethod"])')) {
      siteMotion.confirmSelection(event.target.nextElementSibling);
    }
    if (event.target.name === 'paymentMethod') paymentError.hidden = true;
  });
  form.addEventListener('reset', () => { paymentError.hidden = true; });

  const transport = initializeBookingTransport(form, updateVisit);
  const pricing = initializeBookingPricing(form, new URLSearchParams(location.search), updateVisit);
  form.elements.address.addEventListener('input', updateVisit);

  function refreshSchedule() {
    const ride = transport.read();
    const ready = Boolean(ride.region && form.elements.address.value.trim() && !pricing.missingField()
      && pricing.getChoices().every(choice => readServiceQuantity(choice.input) !== null));
    datePicker.disabled = !ready;
    scheduleSetup.hidden = ready;
    visitPlan = planVisitRequests(ride);
    firstAvailable = visitPlan.firstDate;
    if (!ready) dateInput.value = '';
    if (dateKey(cursor).slice(0, 7) < firstAvailable.slice(0, 7)) {
      cursor = new Date(`${firstAvailable}T12:00:00`);
      cursor.setDate(1);
    }
    const nextContext = JSON.stringify([ready, firstAvailable, dateKey(cursor).slice(0, 7)]);
    if (nextContext !== contextKey) {
      contextKey = nextContext;
      renderCalendar();
    } else {
      updateTimeOptions();
    }
  }

  function updateOperatingStatus() {
    const { date, minute } = jakartaVisitClock();
    const open = isServiceDay(date) && minute >= visitOpens && minute < visitCloses;
    const state = open ? 'open' : 'closed';
    if (operatingStatus.dataset.state === state) return;
    operatingStatus.dataset.state = state;
    operatingStatus.textContent = open ? 'Sedang buka' : 'Sedang tutup';
  }

  function setScheduleMessage(element, message) {
    if (element.textContent !== message) element.textContent = message;
    element.hidden = !message;
  }

  function updateVisitDetails() {
    const noTimesToday = !datePicker.disabled && firstAvailable > visitPlan.current.date && dateInput.value < firstAvailable;
    const nextDate = noTimesToday ? dateFormatter.format(new Date(`${firstAvailable}T12:00:00`)) : '';
    setScheduleMessage(dateGuidance, nextDate ? `Kunjungan bisa diajukan mulai ${nextDate}.` : '');

    pricing.updatePrices();
  }

  function updateVisit() {
    refreshSchedule();
    updateVisitDetails();
  }

  function refreshBookingClock() {
    updateOperatingStatus();
    updateVisit();
  }

  window.addEventListener('focus', refreshBookingClock);
  window.setInterval(refreshBookingClock, 60000);

  function clearSchedule() {
    dateInput.value = '';
    scheduleNote.textContent = scheduleConfirmation;
    updateSelectedDate();
  }

  function clearFormError() {
    formError.hidden = true;
    if (errorControl) {
      const remaining = errorControl.getAttribute('aria-describedby')?.split(/\s+/).filter(id => id !== formError.id) ?? [];
      if (remaining.length) errorControl.setAttribute('aria-describedby', remaining.join(' '));
      else errorControl.removeAttribute('aria-describedby');
      errorControl = undefined;
    }
  }

  function showError(message, control) {
    const row = control.closest('.booking-choice');
    const group = control.closest('.booking-area-fields, .field-row, .booking-selection, .date-picker, .time-options');
    if (row) row.append(formError);
    else (group ?? control.closest('label') ?? control).after(formError);
    formError.textContent = message;
    formError.hidden = false;
    const description = control.getAttribute('aria-describedby');
    control.setAttribute('aria-describedby', description ? `${description} ${formError.id}` : formError.id);
    errorControl = control;
    control.focus();
  }

  function clearEditedError(event) {
    if (!errorControl) return;
    const field = event.target;
    const sameRadioGroup = field.type === 'radio' && field.name === errorControl.name;
    const sameService = field.name === 'service' && field.closest('.booking-choice')?.contains(errorControl);
    const provinceChanged = field.name === 'province' && errorControl.name === 'city';
    if (field === errorControl || sameRadioGroup || sameService || provinceChanged) clearFormError();
  }

  form.addEventListener('input', clearEditedError);
  form.addEventListener('change', clearEditedError);

  form.addEventListener('submit', event => {
    event.preventDefault();
    clearFormError();
    status.textContent = '';
    const name = form.elements.name;
    const phone = form.elements.phone;
    const address = form.elements.address;
    const { province, city } = form.elements;
    const notes = form.elements.notes.value.trim();
    if (!name.value.trim()) return showError('Isi nama pelanggan.', name);
    const digits = phone.value.trim().replace(/[^0-9]/g, '');
    if (!/^\+?[0-9 ()-]+$/.test(phone.value.trim()) || digits.length < 10 || digits.length > 15) {
      return showError('Masukkan nomor WhatsApp yang berisi 10 sampai 15 digit.', phone);
    }
    const ride = transport.read();
    if (!ride.region) {
      return province.value
        ? showError('Pilih kota/kabupaten tujuan.', city)
        : showError('Pilih provinsi tujuan.', province);
    }
    if (!address.value.trim()) return showError('Isi alamat lengkap.', address);

    const choices = pricing.getChoices().map(choice => ({ ...choice, quantity: readServiceQuantity(choice.input) }));
    const missing = pricing.missingField();
    if (missing) return showError(`Lengkapi ${missing[1]}.`, missing[0]);

    const addService = form.querySelector('#booking-add-service');
    const invalidQuantity = choices.find(choice => choice.quantity === null);
    if (invalidQuantity) {
      return showError(`Masukkan jumlah untuk ${invalidQuantity.item} sebagai bilangan bulat minimal 1.`, invalidQuantity.input);
    }
    const { subtotal, pending, valid } = summarizeServicePrices(choices);
    if (!valid) return showError('Periksa kembali jumlah layanan.', choices[0]?.input ?? addService);
    if (!pending && subtotal < minimumServiceTotal) {
      return showError(`Minimum layanan ${rupiah.format(minimumServiceTotal)} per kunjungan. Tambahkan layanan atau ubah jumlah sesuai kebutuhan.`, addService);
    }

    updateVisit();
    const { date: visitDate, arrivalWindow } = readRequestedVisit();
    if (!arrivalWindow) {
      if (!scheduleDateAvailable(visitDate)) {
        return showError('Pilih tanggal kedatangan teknisi.', days.querySelector('button:not(:disabled)') ?? next);
      }
      return showError('Pilih rentang kedatangan teknisi.', timeOptions.querySelector('input'));
    }
    const { start: arrivalFrom, end: arrivalUntil } = arrivalWindow;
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
      date: visitDate, time: arrivalFrom, arrivalTime: arrivalFrom, paymentMethod, status: 'pending-confirmation',
      arrivalFrom, arrivalUntil,
      transport: {
        mode: 'regular', region: ride.region, area: ride.area, postalCode: ride.postalCode,
        distanceKm: null, duration: ride.duration, fee: 0
      }
    };
    schedule.services = choices.map(({ key, service, item, quantity, price }) => ({ key, service, item, quantity, unitPrice: price }));
    if (choices.length === 1) schedule.service = choices[0].service;
    schedule.serviceSubtotal = subtotal;
    schedule.knownTotal = subtotal;
    schedule.pricePending = pending > 0;
    const services = choices.map(({ item, category, quantity, unit, price }) => [
      category, `${item} (${quantity} ${unit}) · ${price === null ? 'Perlu konfirmasi harga' : rupiah.format(price * quantity)}`
    ]);
    const rows = [
      ['Status', 'Menunggu konfirmasi TextileCare'],
      ['Tanggal kedatangan', dateFormatter.format(new Date(`${visitDate}T12:00:00`))],
      ['Rentang kedatangan (WIB)', `${arrivalFrom}–${arrivalUntil}`],
      ['Transportasi', 'Reguler'],
      ['Ongkir', 'Gratis'],
      ['Nama', name.value.trim()], ['Nomor WhatsApp', phone.value.trim()],
      ['Wilayah tujuan', ride.area], ['Kode pos', ride.postalCode], ['Alamat lengkap', address.value.trim()], ...services,
      ['Biaya layanan', !pending || subtotal ? rupiah.format(subtotal) : ''],
      ['Konfirmasi harga', pending ? `${pending} opsi masih perlu dikonfirmasi` : ''],
      [pending ? 'Subtotal terhitung' : 'Total', !pending || subtotal ? rupiah.format(subtotal) : ''],
      ['Metode pembayaran', paymentLabel], ['Catatan', notes], ['Nama file foto', photo?.name]
    ].filter(([, value]) => value);
    summary.replaceChildren();
    for (const [label, value] of rows) {
      const row = document.createElement('div');
      row.className = 'summary-row';
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      summary.append(row);
    }
    const message = new URL(whatsappBase);
    message.searchParams.set('text', [
      'Halo TextileCare, saya ingin mengajukan kunjungan teknisi.', '',
      ...rows.map(([label, value]) => `${label}: ${value}`), '',
      'Mohon konfirmasi jadwal kunjungan dan rincian biaya.'
    ].join('\n'));
    whatsapp.href = message.href;
    saveError.hidden = true;
    dialog.showModal();
    siteMotion.openDialog(dialog);
  });

  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => summary.replaceChildren());

  function arrivalStillValid(request, ride) {
    return planVisitRequests(ride).windowsOn(request.date)
      .some(({ start, end }) => start === request.arrivalFrom && end === request.arrivalUntil);
  }

  function reviewStillValid() {
    saveError.hidden = true;
    if (arrivalStillValid(schedule, transport.read())) return true;
    saveError.textContent = 'Rentang yang dipilih sudah tidak tersedia. Tutup ringkasan dan pilih rentang lain.';
    saveError.hidden = false;
    updateVisit();
    return false;
  }

  whatsapp.addEventListener('click', event => {
    if (!reviewStillValid()) event.preventDefault();
  });

  dialog.querySelector('.dialog-confirm').addEventListener('click', () => {
    if (!reviewStillValid()) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (!Array.isArray(saved)) throw new TypeError('Unexpected booking storage');
      saved.push({ ...schedule, createdAt: new Date().toISOString() });
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      saveError.textContent = 'Browser tidak bisa menyimpan pemesanan. Periksa izin penyimpanan, lalu coba lagi.';
      saveError.hidden = false;
      return;
    }
    dialog.close();
    form.reset();
    saveContactDraft();
    transport.reset();
    clearSchedule();
    pricing.afterReset();
    updateVisit();
    const sendLink = whatsapp.cloneNode(true);
    const request = schedule;
    sendLink.addEventListener('click', event => {
      if (arrivalStillValid(request, request.transport)) return;
      event.preventDefault();
      status.textContent = 'Jam permintaan sudah berubah. Pilih jadwal kembali sebelum mengirim pesan.';
    });
    status.replaceChildren('Permintaan tersimpan di browser. Kirim ringkasannya untuk meminta konfirmasi.', sendLink);
    siteMotion.reveal(status);
  });

  controls.disabled = false;
  updateOperatingStatus();
  updateVisit();
  controls.hidden = false;
  form.querySelector('#booking-unavailable').hidden = true;
}
