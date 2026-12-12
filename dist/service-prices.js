const minimumServiceTotal = 275000;
const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
});

const serviceOptions = new Map(Object.entries({
  Sofa: [
    ['paket-sofa', 'Paket Sofa', 'paket', 330000, '1 sofa kain hingga 3 dudukan.',
      'Teknisi memeriksa bahan pelapis dan bagian yang bernoda. Dudukan, sandaran, lengan, dan lipatan yang terjangkau dibersihkan dengan metode yang sesuai untuk kain sofa.'],
    ['sofa-1', 'Sofa kain 1 dudukan', 'sofa', 110000],
    ['sofa-2', 'Sofa kain 2 dudukan', 'sofa', 220000],
    ['sofa-3', 'Sofa kain 3 dudukan', 'sofa', 330000],
    ['sofa-bed', 'Sofa bed standar', 'unit', 300000],
    ['kursi-makan', 'Kursi makan berlapis kain', 'kursi', 65000],
    ['kursi-kantor', 'Kursi kantor berlapis kain', 'kursi', 85000],
    ['sofa-sudut', 'Sofa sudut, kursi jenis lain, atau bahan belum diketahui', 'unit'],
    ['headboard-pouf', 'Headboard atau pouf', 'unit']
  ],
  Karpet: [
    ['paket-karpet', 'Paket Karpet', 'paket', 315000, '1 karpet standar hingga 7 m².',
      'Teknisi memeriksa jenis serat dan kondisi bagian yang sering diinjak. Debu di permukaan dan sela serat dibersihkan dengan metode yang sesuai untuk bahan karpet.'],
    ['karpet-kecil', 'Karpet standar kecil', 'karpet', 135000, 'Hingga 3 m²'],
    ['karpet-sedang', 'Karpet standar sedang', 'karpet', 225000, 'Lebih dari 3 hingga 5 m²'],
    ['karpet-ukuran', 'Karpet besar atau belum tahu ukuran', 'karpet'],
    ['karpet-khusus', 'Karpet wol, tenun tangan, atau kantor', 'karpet']
  ],
  Tirai: [
    ['paket-gorden', 'Paket Gorden', 'paket', 290000, '2 panel gorden kain, hingga 3 m² per panel.',
      'Panel dibersihkan di tempat saat gorden masih terpasang pada rel. Teknisi menyesuaikan metode dengan jenis kain untuk membersihkan permukaan panel dan lipatannya.'],
    ['vitrase', 'Vitrase atau voile', 'panel', 120000, 'Panel hingga 3 m², dibersihkan di tempat'],
    ['gorden-kain', 'Gorden kain standar', 'panel', 145000, 'Panel hingga 3 m², dibersihkan di tempat'],
    ['blackout', 'Gorden blackout', 'panel', 165000, 'Panel hingga 3 m², dibersihkan di tempat'],
    ['gorden-ukuran', 'Panel besar, lepas-pasang, atau belum tahu ukuran', 'panel'],
    ['roman-shade', 'Roman shade', 'unit']
  ],
  'Tekstil Tidur': [
    ['paket-tekstil', 'Paket Tekstil Tidur', 'paket', 350000, '1 kasur ukuran queen.',
      'Teknisi memeriksa kain pelapis, termasuk bagian yang bernoda. Perawatan meliputi permukaan tempat tidur dan tepian kasur dengan metode yang sesuai bahan pelapis.'],
    ['single', 'Kasur single', 'kasur', 290000],
    ['queen', 'Kasur queen', 'kasur', 350000],
    ['king', 'Kasur king', 'kasur', 420000],
    ['kasur-ukuran', 'Kasur ukuran lain atau belum tahu ukuran', 'kasur'],
    ['topper', 'Topper single', 'unit', 150000],
    ['bed-cover', 'Bed cover standar', 'unit', 90000],
    ['sprei', 'Sprei standar', 'unit', 45000],
    ['bantal-guling', 'Bantal atau guling', 'buah', 35000],
    ['tekstil-khusus', 'Perlengkapan tidur ukuran atau bahan khusus', 'unit']
  ],
  'Perawatan Khusus': [
    ['paket-khusus', 'Paket Perawatan Khusus', 'paket', 585000, 'Untuk sofa, karpet, gorden, atau tekstil tidur.',
      'Teknisi memeriksa bahan dan kondisi tekstil sebelum menentukan penanganan noda, bau, atau perlindungan kain sesuai kebutuhan. Cantumkan jenis dan ukuran tekstil di catatan pemesanan.'],
    ['noda', 'Noda membandel', 'barang', null, 'Acuan Rp75.000–Rp150.000 per barang'],
    ['bau', 'Penghilang bau berat', 'barang', null, 'Acuan Rp75.000–Rp150.000 per barang'],
    ['anti-tungau', 'Perawatan anti-tungau dan antibakteri', 'barang'],
    ['pelindung', 'Pelindung kain sofa standar', 'dudukan', 85000]
  ]
}).map(([service, options]) => [service, options.map(([id, item, unit, price = null, detail = '', description = '']) =>
  ({ key: `${service}:${id}`, service, item, unit, price, detail, description })
)]));

const legacyServiceOptions = new Map(Object.entries({
  'Sofa:Sofa Kain': 'Sofa:sofa-sudut',
  'Sofa:Sofa Bed': 'Sofa:sofa-bed',
  'Sofa:Kursi Makan & Kantor': 'Sofa:sofa-sudut',
  'Sofa:Headboard & Pouf': 'Sofa:headboard-pouf',
  'Karpet:Karpet Kain': 'Karpet:karpet-ukuran',
  'Karpet:Karpet Wool & Tangan': 'Karpet:karpet-khusus',
  'Karpet:Rug Dekoratif': 'Karpet:karpet-ukuran',
  'Karpet:Karpet Kantor': 'Karpet:karpet-khusus',
  'Tirai:Gorden Kain': 'Tirai:gorden-ukuran',
  'Tirai:Vitrase & Voile': 'Tirai:gorden-ukuran',
  'Tirai:Blackout': 'Tirai:gorden-ukuran',
  'Tirai:Roman Shade': 'Tirai:roman-shade',
  'Tekstil Tidur:Kasur': 'Tekstil Tidur:kasur-ukuran',
  'Tekstil Tidur:Bed Cover & Sprei': 'Tekstil Tidur:tekstil-khusus',
  'Tekstil Tidur:Bantal & Guling': 'Tekstil Tidur:bantal-guling',
  'Tekstil Tidur:Topper': 'Tekstil Tidur:tekstil-khusus',
  'Perawatan Khusus:Noda Membandel': 'Perawatan Khusus:noda',
  'Perawatan Khusus:Penghilang Bau': 'Perawatan Khusus:bau',
  'Perawatan Khusus:Anti Tungau & Antibakteri': 'Perawatan Khusus:anti-tungau',
  'Perawatan Khusus:Pelindung Kain': 'Perawatan Khusus:pelindung'
}));

const serviceOptionsByKey = new Map([...serviceOptions.values()].flat().map(option => [option.key, option]));

function readServiceChoices(request) {
  const choices = new Map();
  const scopes = request.getAll('scope');
  if (!scopes.length && request.has('service') && request.has('item')) {
    scopes.push(`${request.get('service')}:${request.get('item')}`);
  }
  for (const scope of scopes) {
    const [service, id, count = '1', extra] = scope.split(':');
    const key = `${service}:${id}`;
    const option = serviceOptionsByKey.get(legacyServiceOptions.get(key) ?? key);
    const quantity = Number(count);
    if (!option || extra !== undefined || !/^\d+$/.test(count) || quantity < 1 || !Number.isSafeInteger(quantity)) continue;
    if (!choices.has(option.key)) choices.set(option.key, { ...option, quantity });
  }
  return choices;
}

function writeServiceChoice(url, option, quantity) {
  url.searchParams.append('scope', quantity === 1 ? option.key : `${option.key}:${quantity}`);
}

function servicePriceLabel({ price, unit }) {
  return price === null ? 'Perlu konfirmasi harga' : `${rupiah.format(price)} per ${unit}`;
}

function readServiceQuantity(input) {
  const quantity = input.valueAsNumber;
  return /^\d+$/.test(input.value) && input.validity.valid && Number.isSafeInteger(quantity) && quantity >= 1
    ? quantity : null;
}

function summarizeServicePrices(choices) {
  let subtotal = 0;
  let pending = 0;
  let valid = choices.length > 0;
  for (const { price, quantity } of choices) {
    if (quantity === null) valid = false;
    if (price === null) pending++;
    else if (quantity !== null) subtotal += price * quantity;
  }
  return { subtotal, pending, valid: valid && Number.isSafeInteger(subtotal) };
}
