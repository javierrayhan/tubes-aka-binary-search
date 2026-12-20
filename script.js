const MAKS_N = 1000000;
const JUMLAH_QUERY = 1000;
const PUTARAN_UKUR = 3;
const BARIS_PER_HALAMAN = 50;
const MAKS_SISWA_TAMPIL = 30;

// ================== BAGIAN DATA ==================

function hitungNilaiAkhir(siswa) {
  const rata = (siswa.math + siswa.reading + siswa.writing) / 3;
  return Math.round(rata * 100) / 100;
}

// Generator angka acak dengan seed (mulberry32), supaya hasilnya sama setiap dijalankan.
// Math.random() tidak bisa diberi seed.
function buatAcak(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function acakUrutan(daftar, acak) {
  for (let i = daftar.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1));
    [daftar[i], daftar[j]] = [daftar[j], daftar[i]];
  }
}

// Urut nilai akhir, kalau sama urut ID
function bandingkanSiswa(a, b) {
  if (a.nilaiAkhir !== b.nilaiAkhir) {
    return a.nilaiAkhir - b.nilaiAkhir;
  }
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

// Menyiapkan n data yang sudah terurut.
// n <= 1000 memakai sebagian data asli, n > 1000 mengulang data asli dengan ID baru.
function siapkanData(n) {
  const jumlahAsli = DATA_SISWA.length;
  const urutan = DATA_SISWA.map((_, i) => i);
  acakUrutan(urutan, buatAcak(42));

  const siswa = [];
  for (let i = 0; i < n; i++) {
    const [id, gender, math, reading, writing, persiapan] = DATA_SISWA[urutan[i % jumlahAsli]];
    const data = { id, gender, math, reading, writing, persiapan };

    if (n > jumlahAsli) {
      const salinanKe = Math.floor(i / jumlahAsli) + 1;
      data.id = id + '-' + salinanKe;
    }
    data.nilaiAkhir = hitungNilaiAkhir(data);
    siswa.push(data);
  }
  siswa.sort(bandingkanSiswa);

  // Binary search hanya butuh nilainya, jadi disimpan di array terpisah
  const nilai = Float64Array.from(siswa, s => s.nilaiAkhir);
  return { siswa, nilai };
}

// Data yang pernah dibuat disimpan supaya tidak perlu diurutkan ulang
const dataTersimpan = new Map();

function ambilData(n) {
  if (!dataTersimpan.has(n)) {
    if (dataTersimpan.size > 4) {
      dataTersimpan.clear();
    }
    dataTersimpan.set(n, siapkanData(n));
  }
  return dataTersimpan.get(n);
}

// ================== BAGIAN ALGORITMA ==================

function binarySearchIteratif(data, x) {
  let low = 0;
  let high = data.length - 1;

  while (low <= high) {
    const mid = (low + high) >>> 1;   // bagi 2, dibulatkan ke bawah
    if (data[mid] === x) {
      return mid;
    } else if (data[mid] < x) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;   // tidak ketemu
}

function binarySearchRekursif(data, x, low = 0, high = data.length - 1) {
  if (low > high) {
    return -1;   // basis: tidak ketemu
  }

  const mid = (low + high) >>> 1;
  if (data[mid] === x) {
    return mid;   // basis: ketemu
  } else if (data[mid] < x) {
    return binarySearchRekursif(data, x, mid + 1, high);
  } else {
    return binarySearchRekursif(data, x, low, mid - 1);
  }
}

// Dua fungsi jejak di bawah sama dengan algoritma di atas, tapi mencatat setiap langkah.
// Tidak dipakai saat mengukur waktu.

function jejakIteratif(data, x) {
  const langkah = [];
  let low = 0;
  let high = data.length - 1;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    langkah.push({ low, high, mid, nilai: data[mid] });
    if (data[mid] === x) {
      return { indeks: mid, langkah };
    } else if (data[mid] < x) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return { indeks: -1, langkah };
}

function jejakRekursif(data, x, low = 0, high = data.length - 1, langkah = []) {
  if (low > high) {
    return { indeks: -1, langkah };
  }

  const mid = (low + high) >>> 1;
  langkah.push({ low, high, mid, nilai: data[mid] });
  if (data[mid] === x) {
    return { indeks: mid, langkah };
  } else if (data[mid] < x) {
    return jejakRekursif(data, x, mid + 1, high, langkah);
  } else {
    return jejakRekursif(data, x, low, mid - 1, langkah);
  }
}

// Satu nilai bisa dimiliki banyak siswa, jadi cari batas kiri dan kanannya
function cariNilaiSama(data, indeks) {
  let kiri = indeks;
  let kanan = indeks;
  while (kiri > 0 && data[kiri - 1] === data[indeks]) {
    kiri--;
  }
  while (kanan < data.length - 1 && data[kanan + 1] === data[indeks]) {
    kanan++;
  }
  return { kiri, kanan };
}

// Jumlah langkah maksimum menurut teori
function langkahMaksimum(n) {
  return Math.floor(Math.log2(n)) + 1;
}

// ================== BAGIAN PENGUKURAN WAKTU ==================

function buatTarget(data, skenario) {
  const n = data.length;
  const acak = buatAcak(7);
  const target = new Float64Array(JUMLAH_QUERY);

  for (let i = 0; i < JUMLAH_QUERY; i++) {
    if (skenario === 'best') {
      target[i] = data[(n - 1) >>> 1];             // elemen tengah, langsung ketemu
    } else if (skenario === 'average') {
      target[i] = data[Math.floor(acak() * n)];    // nilai acak yang ada di data
    } else {
      target[i] = 101 + acak();                    // tidak ada di data (lebih dari 100)
    }
  }
  return target;
}

// Mengembalikan rata-rata waktu per pencarian dalam nanodetik.
// Pengulangan digandakan terus sampai total waktunya mencapai minimumMs.
function ukurWaktu(cari, data, target, minimumMs) {
  let cek = 0;   // supaya hasil pencarian "dipakai"

  // Pemanasan, supaya kode sudah dioptimasi browser sebelum diukur
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < target.length; i++) {
      cek += cari(data, target[i]);
    }
  }

  let pengulangan = 1;
  while (true) {
    const mulai = performance.now();
    for (let r = 0; r < pengulangan; r++) {
      for (let i = 0; i < target.length; i++) {
        cek += cari(data, target[i]);
      }
    }
    const durasiMs = performance.now() - mulai;

    if (durasiMs >= minimumMs) {
      const nanodetik = durasiMs * 1e6 / (pengulangan * target.length);
      return { nanodetik, cek };
    }
    pengulangan *= 2;
  }
}

function median(daftar) {
  if (daftar.length === 0) {
    return null;
  }
  daftar.sort((a, b) => a - b);
  return daftar[Math.floor(daftar.length / 2)];
}

function rataRataLangkah(data, target) {
  const jumlahSampel = 200;
  let total = 0;
  for (let i = 0; i < jumlahSampel; i++) {
    total += jejakIteratif(data, target[i]).langkah.length;
  }
  return total / jumlahSampel;
}

async function ujiSatuUkuran(n, pengaturan) {
  const data = ambilData(n).nilai;
  const target = buatTarget(data, pengaturan.skenario);
  const waktuIteratif = [];
  const waktuRekursif = [];

  const ukurIteratif = () => {
    if (pengaturan.pakaiIteratif) {
      waktuIteratif.push(ukurWaktu(binarySearchIteratif, data, target, pengaturan.minimumMs).nanodetik);
    }
  };
  const ukurRekursif = () => {
    if (pengaturan.pakaiRekursif) {
      waktuRekursif.push(ukurWaktu(binarySearchRekursif, data, target, pengaturan.minimumMs).nanodetik);
    }
  };

  // Urutannya diselang-seling supaya tidak ada algoritma yang selalu diukur duluan
  for (let putaran = 0; putaran < PUTARAN_UKUR; putaran++) {
    if (putaran % 2 === 0) {
      ukurIteratif();
      ukurRekursif();
    } else {
      ukurRekursif();
      ukurIteratif();
    }
    await beriJeda();
  }

  return {
    n,
    langkah: rataRataLangkah(data, target),
    teori: langkahMaksimum(n),
    iteratif: median(waktuIteratif),
    rekursif: median(waktuRekursif)
  };
}

// ================== FUNGSI BANTU TAMPILAN ==================

function elemen(id) {
  return document.getElementById(id);
}

// Memberi kesempatan browser memperbarui tampilan di tengah pengukuran
function beriJeda() {
  return new Promise(selesai => setTimeout(selesai, 0));
}

function formatDesimal(angka, digit = 2) {
  if (angka === null) {
    return '–';
  }
  return angka.toLocaleString('id-ID', {
    minimumFractionDigits: digit,
    maximumFractionDigits: digit
  });
}

function formatBulat(angka) {
  return angka.toLocaleString('id-ID');
}

function formatSingkat(angka) {
  if (angka >= 1e6) return angka / 1e6 + 'jt';
  if (angka >= 1e3) return angka / 1e3 + 'rb';
  return String(angka);
}

function bukaTab(idPanel) {
  for (const tombol of document.querySelectorAll('[role=tab]')) {
    const aktif = tombol.dataset.panel === idPanel;
    tombol.setAttribute('aria-selected', aktif);
    elemen(tombol.dataset.panel).hidden = !aktif;
  }
  if (idPanel === 'panel-uji') {
    gambarGrafik();
  }
}

// ================== TAB UJI RUNNING TIME ==================

let hasilUji = [];
let namaSkenario = '';

// "1, 10, 1.000" -> [1, 10, 1000], tanpa duplikat dan sudah terurut
function bacaDaftarN(teks) {
  const angka = teks
    .split(/[,;\s]+/)
    .map(bagian => parseInt(bagian.replace(/\./g, ''), 10))
    .filter(n => n >= 1 && n <= MAKS_N);
  return [...new Set(angka)].sort((a, b) => a - b);
}

async function jalankanUji(event) {
  event.preventDefault();
  const status = elemen('status-uji');
  const progres = elemen('isi-progres');
  const pilihanSkenario = elemen('skenario');

  const pengaturan = {
    pakaiIteratif: elemen('pakai-iteratif').checked,
    pakaiRekursif: elemen('pakai-rekursif').checked,
    skenario: pilihanSkenario.value,
    minimumMs: Math.max(5, Math.min(500, Number(elemen('waktu-minimum').value) || 20))
  };
  if (!pengaturan.pakaiIteratif && !pengaturan.pakaiRekursif) {
    status.textContent = 'Pilih minimal satu algoritma.';
    return;
  }

  const daftarN = bacaDaftarN(elemen('daftar-n').value);
  if (daftarN.length === 0) {
    status.textContent = 'Isi input size dengan angka 1 – 1.000.000.';
    return;
  }

  namaSkenario = pilihanSkenario.selectedOptions[0].textContent.split(' – ')[0];
  hasilUji = [];
  elemen('tombol-jalankan').disabled = true;

  for (let i = 0; i < daftarN.length; i++) {
    status.textContent = `Mengukur n = ${formatBulat(daftarN[i])} (${i + 1}/${daftarN.length})…`;
    progres.style.width = i / daftarN.length * 100 + '%';
    await beriJeda();

    hasilUji.push(await ujiSatuUkuran(daftarN[i], pengaturan));
    tampilkanTabelUji();
    tampilkanRingkasan();
    gambarGrafik();
  }

  progres.style.width = '100%';
  status.textContent = `Selesai: ${daftarN.length} ukuran input, skenario ${namaSkenario.toLowerCase()}.`;
  elemen('tombol-jalankan').disabled = false;
}

function tampilkanTabelUji() {
  let baris = '';
  for (const hasil of hasilUji) {
    let rasio = '–';
    if (hasil.iteratif && hasil.rekursif) {
      rasio = formatDesimal(hasil.rekursif / hasil.iteratif) + '×';
    }
    baris += `
      <tr>
        <td class="angka">${formatBulat(hasil.n)}</td>
        <td class="angka">${formatDesimal(hasil.langkah)}</td>
        <td class="angka">${hasil.teori}</td>
        <td class="angka">${formatDesimal(hasil.iteratif)}</td>
        <td class="angka">${formatDesimal(hasil.rekursif)}</td>
        <td class="angka">${rasio}</td>
      </tr>`;
  }
  elemen('isi-tabel-uji').innerHTML = baris;
}

function tampilkanRingkasan() {
  const awal = hasilUji[0];
  const akhir = hasilUji[hasilUji.length - 1];

  const isi = [
    ['Skenario', namaSkenario],
    ['n terbesar', formatBulat(akhir.n)]
  ];
  if (akhir.iteratif !== null) {
    isi.push(['Iteratif @ n terbesar', formatDesimal(akhir.iteratif) + ' ns']);
  }
  if (akhir.rekursif !== null) {
    isi.push(['Rekursif @ n terbesar', formatDesimal(akhir.rekursif) + ' ns']);
  }
  if (hasilUji.length > 1) {
    const kelipatanN = Math.round(akhir.n / awal.n);
    const kenaikan = (akhir.iteratif ?? akhir.rekursif) / (awal.iteratif ?? awal.rekursif);
    isi.push([`Kenaikan waktu saat n ×${formatBulat(kelipatanN)}`, formatDesimal(kenaikan) + '×']);
  }

  elemen('ringkasan').innerHTML = isi
    .map(([label, nilai]) => `<div><span>${label}</span><strong>${nilai}</strong></div>`)
    .join('');
  elemen('judul-grafik').textContent = `Running time per pencarian — ${namaSkenario.toLowerCase()}`;
}

// ---------- Grafik (SVG) ----------

// Jarak antar garis bantu dibulatkan ke 1, 2, 5, atau 10 (kali pangkat 10)
function jarakRapi(jarak) {
  const pangkat = 10 ** Math.floor(Math.log10(jarak));
  const rasio = jarak / pangkat;
  if (rasio < 1.5) return pangkat;
  if (rasio < 3) return 2 * pangkat;
  if (rasio < 7) return 5 * pangkat;
  return 10 * pangkat;
}

// Angka yang ditulis di sumbu x
function labelSumbuX(daftarN, pakaiLog, layarSempit) {
  let label = [];
  if (pakaiLog) {
    // n pertama, n terakhir, dan kelipatan 10
    label = daftarN.filter((n, i) => {
      const pangkatSepuluh = Math.abs(Math.log10(n) % 1) < 1e-9;
      return i === 0 || i === daftarN.length - 1 || pangkatSepuluh;
    });
  } else {
    const terbesar = Math.max(...daftarN);
    const jarak = jarakRapi(terbesar / 5);
    for (let n = 0; n <= terbesar; n += jarak) {
      label.push(n || 1);
    }
  }

  if (layarSempit) {
    const lompat = Math.ceil(label.length / 4);
    label = label.filter((_, i) => i % lompat === 0 || i === label.length - 1);
  }
  return label;
}

function teksSvg(x, y, isi, posisi = 'middle') {
  return `<text x="${x}" y="${y}" text-anchor="${posisi}" font-size="12" fill="var(--teks-redup)">${isi}</text>`;
}

function gambarGrafik() {
  const svg = elemen('grafik');
  const lebar = svg.clientWidth;
  const tinggi = svg.clientHeight;
  if (!lebar || !tinggi) {
    return;   // tab sedang disembunyikan
  }
  if (hasilUji.length === 0) {
    svg.innerHTML = `
      <text x="${lebar / 2}" y="${tinggi / 2}" text-anchor="middle" font-size="15" fill="var(--teks-redup)">
        Grafik muncul setelah pengukuran dijalankan
      </text>`;
    return;
  }

  const pakaiLog = elemen('skala-log').checked;
  const layarSempit = lebar < 520;

  // Batas area gambar
  const kiri = layarSempit ? 44 : 60;
  const kanan = lebar - (layarSempit ? 30 : 48);
  const atas = 18;
  const bawah = tinggi - 44;

  // Mengubah nilai data menjadi posisi piksel
  const daftarN = hasilUji.map(hasil => hasil.n);
  const skalaN = n => pakaiLog ? Math.log10(n) : n;
  const minN = skalaN(Math.min(...daftarN));
  const maksN = skalaN(Math.max(...daftarN));
  const maksWaktu = Math.max(...hasilUji.flatMap(hasil => [hasil.iteratif || 0, hasil.rekursif || 0])) * 1.12 || 1;
  const maksLangkah = Math.max(...hasilUji.map(hasil => hasil.teori)) * 1.12;

  const posisiX = n => {
    const bagian = maksN === minN ? 0.5 : (skalaN(n) - minN) / (maksN - minN);
    return kiri + bagian * (kanan - kiri);
  };
  const posisiWaktu = waktu => bawah - waktu / maksWaktu * (bawah - atas);
  const posisiLangkah = langkah => bawah - langkah / maksLangkah * (bawah - atas);

  const buatGaris = (kolom, posisiY) => {
    const titik = hasilUji
      .filter(hasil => hasil[kolom] !== null)
      .map(hasil => posisiX(hasil.n).toFixed(1) + ',' + posisiY(hasil[kolom]).toFixed(1));
    return 'M' + titik.join('L');
  };

  let gambar = '';

  // Sumbu kiri: waktu
  const jarakWaktu = jarakRapi(maksWaktu / 5);
  for (let waktu = 0; waktu <= maksWaktu; waktu += jarakWaktu) {
    const y = posisiWaktu(waktu);
    gambar += `<line x1="${kiri}" x2="${kanan}" y1="${y}" y2="${y}" stroke="var(--garis)"/>`;
    gambar += teksSvg(kiri - 8, y + 4, formatDesimal(waktu, jarakWaktu < 1 ? 1 : 0), 'end');
  }
  const tengahY = (atas + bawah) / 2;
  gambar += `<g transform="rotate(-90 14 ${tengahY})">${teksSvg(14, tengahY, 'ns / pencarian')}</g>`;

  // Sumbu bawah: n
  for (const n of labelSumbuX(daftarN, pakaiLog, layarSempit)) {
    gambar += teksSvg(posisiX(n), bawah + 18, formatSingkat(n));
  }
  const judulSumbuX = 'input size n' + (pakaiLog ? ' (skala log)' : '');
  gambar += teksSvg((kiri + kanan) / 2, tinggi - 6, judulSumbuX);

  // Sumbu kanan: jumlah langkah teori
  for (let langkah = 5; langkah <= maksLangkah; langkah += 5) {
    gambar += teksSvg(kanan + 8, posisiLangkah(langkah) + 4, langkah, 'start');
  }
  gambar += `<path d="${buatGaris('teori', posisiLangkah)}" fill="none"
    stroke="var(--teks-redup)" stroke-dasharray="5 5" stroke-width="1.5"/>`;

  // Garis hasil pengukuran
  const warna = { iteratif: 'var(--abu-grafik)', rekursif: 'var(--biru)' };
  for (const algoritma of ['iteratif', 'rekursif']) {
    const hasilAda = hasilUji.filter(hasil => hasil[algoritma] !== null);
    if (hasilAda.length === 0) {
      continue;
    }
    gambar += `<path d="${buatGaris(algoritma, posisiWaktu)}" fill="none"
      stroke="${warna[algoritma]}" stroke-width="3" stroke-linejoin="round"/>`;
    for (const hasil of hasilAda) {
      gambar += `
        <circle cx="${posisiX(hasil.n)}" cy="${posisiWaktu(hasil[algoritma])}" r="4" fill="${warna[algoritma]}">
          <title>n=${formatBulat(hasil.n)}: ${formatDesimal(hasil[algoritma])} ns</title>
        </circle>`;
    }
  }

  gambar += `<line x1="${kiri}" x2="${kanan}" y1="${bawah}" y2="${bawah}" stroke="var(--teks)" stroke-width="2"/>`;
  svg.innerHTML = gambar;
}

// ================== TAB CARI SISWA ==================

const HEADER_TABEL_SISWA = `
  <thead>
    <tr>
      <th class="angka">indeks</th>
      <th>ID</th>
      <th class="angka">nilai akhir</th>
      <th class="angka">math</th>
      <th class="angka">reading</th>
      <th class="angka">writing</th>
      <th>JK</th>
      <th>test prep</th>
    </tr>
  </thead>`;

function barisSiswa(siswa, indeks, cocok) {
  return `
    <tr class="${cocok ? 'cocok' : ''}">
      <td class="angka">${indeks}</td>
      <td>${siswa.id}</td>
      <td class="angka">${formatDesimal(siswa.nilaiAkhir)}</td>
      <td class="angka">${siswa.math}</td>
      <td class="angka">${siswa.reading}</td>
      <td class="angka">${siswa.writing}</td>
      <td>${siswa.gender === 'F' ? 'P' : 'L'}</td>
      <td>${siswa.persiapan}</td>
    </tr>`;
}

function tabelJejak(langkah, x) {
  let baris = '';
  langkah.forEach((l, i) => {
    let keputusan;
    if (l.nilai === x) {
      keputusan = 'sama → ketemu';
    } else if (l.nilai < x) {
      keputusan = 'a[mid] &lt; x → kanan';
    } else {
      keputusan = 'a[mid] &gt; x → kiri';
    }
    baris += `
      <tr>
        <td class="angka">${i + 1}</td>
        <td class="angka">${formatBulat(l.low)}</td>
        <td class="angka">${formatBulat(l.high)}</td>
        <td class="angka">${formatBulat(l.mid)}</td>
        <td class="angka">${formatDesimal(l.nilai)}</td>
        <td>${keputusan}</td>
      </tr>`;
  });

  return `
    <div>
      <h3>Jejak langkah</h3>
      <div class="gulir">
        <table>
          <thead>
            <tr>
              <th class="angka">#</th>
              <th class="angka">lo</th>
              <th class="angka">hi</th>
              <th class="angka">mid</th>
              <th class="angka">a[mid]</th>
              <th>keputusan</th>
            </tr>
          </thead>
          <tbody>${baris}</tbody>
        </table>
      </div>
    </div>`;
}

// Siswa yang nilainya cocok, ditambah 2 baris sebelum dan sesudahnya sebagai konteks
function tabelSiswaCocok(siswa, kiri, kanan, x) {
  const mulai = Math.max(0, kiri - 2);
  const akhir = Math.min(siswa.length - 1, Math.min(kanan, kiri + MAKS_SISWA_TAMPIL - 1) + 2);

  let baris = '';
  for (let i = mulai; i <= akhir; i++) {
    baris += barisSiswa(siswa[i], i, i >= kiri && i <= kanan);
  }
  const jumlah = kanan - kiri + 1;
  const catatan = jumlah > MAKS_SISWA_TAMPIL ? ` (${MAKS_SISWA_TAMPIL} pertama)` : '';

  return `
    <div>
      <h3>Siswa dengan nilai ${formatDesimal(x)}${catatan}</h3>
      <div class="gulir">
        <table>${HEADER_TABEL_SISWA}<tbody>${baris}</tbody></table>
      </div>
    </div>`;
}

function cariSiswa(event) {
  event.preventDefault();
  const hasilCari = elemen('hasil-cari');

  const x = Math.round(parseFloat(elemen('cari-nilai').value) * 100) / 100;
  if (isNaN(x)) {
    hasilCari.innerHTML = '<p class="gagal">Masukkan angka nilai akhir.</p>';
    return;
  }
  const inputN = parseInt(elemen('cari-n').value, 10) || 1000;
  const n = Math.max(1, Math.min(MAKS_N, inputN));
  const algoritma = document.querySelector('[name=algoritma-cari]:checked').value;

  const { siswa, nilai } = ambilData(n);
  let waktu, jejak;
  if (algoritma === 'iteratif') {
    waktu = ukurWaktu(binarySearchIteratif, nilai, [x], 5).nanodetik;
    jejak = jejakIteratif(nilai, x);
  } else {
    waktu = ukurWaktu(binarySearchRekursif, nilai, [x], 5).nanodetik;
    jejak = jejakRekursif(nilai, x);
  }

  const jumlahLangkah = jejak.langkah.length;
  const info = `${algoritma} · n = ${formatBulat(n)} · ${formatDesimal(waktu)} ns per pencarian`;

  if (jejak.indeks === -1) {
    hasilCari.innerHTML = `
      <p class="status-cari gagal">Nilai ${formatDesimal(x)} tidak ditemukan (${jumlahLangkah} langkah)</p>
      <p class="keterangan">${info} · pencarian berhenti saat rentang kosong (lo &gt; hi)</p>
      <div class="detail-cari">${tabelJejak(jejak.langkah, x)}</div>`;
    return;
  }

  const { kiri, kanan } = cariNilaiSama(nilai, jejak.indeks);
  hasilCari.innerHTML = `
    <p class="status-cari">Ditemukan di indeks ${formatBulat(jejak.indeks)} setelah ${jumlahLangkah} langkah</p>
    <p class="keterangan">
      ${info} · ⌊log₂n⌋+1 = ${langkahMaksimum(n)} ·
      ${formatBulat(kanan - kiri + 1)} siswa memiliki nilai akhir ${formatDesimal(x)}
      (indeks ${formatBulat(kiri)}–${formatBulat(kanan)})
    </p>
    <div class="detail-cari">
      ${tabelJejak(jejak.langkah, x)}
      ${tabelSiswaCocok(siswa, kiri, kanan, x)}
    </div>`;
}

// ================== TAB DATA TERURUT ==================

function tampilkanHalaman(halaman) {
  const { siswa } = ambilData(1000);
  const jumlahHalaman = Math.ceil(siswa.length / BARIS_PER_HALAMAN);
  const mulai = halaman * BARIS_PER_HALAMAN;
  const akhir = Math.min(siswa.length, mulai + BARIS_PER_HALAMAN);

  let baris = '';
  for (let i = mulai; i < akhir; i++) {
    baris += barisSiswa(siswa[i], i, false);
  }
  elemen('tabel-data').innerHTML = `${HEADER_TABEL_SISWA}<tbody>${baris}</tbody>`;

  let tombol = '';
  for (let h = 0; h < jumlahHalaman; h++) {
    const dari = h * BARIS_PER_HALAMAN;
    const sampai = Math.min(siswa.length, dari + BARIS_PER_HALAMAN) - 1;
    const kelas = h === halaman ? 'aktif' : '';
    tombol += `<button type="button" class="${kelas}" data-halaman="${h}">${dari}–${sampai}</button>`;
  }
  elemen('nomor-halaman').innerHTML = tombol;
}

// ================== PROGRAM UTAMA ==================

// Menunggu halaman selesai dimuat, karena DATA_SISWA ada di script setelah ini
document.addEventListener('DOMContentLoaded', () => {
  for (const tombol of document.querySelectorAll('[role=tab]')) {
    tombol.addEventListener('click', () => bukaTab(tombol.dataset.panel));
  }
  for (const tombol of document.querySelectorAll('[data-ukuran]')) {
    tombol.addEventListener('click', () => {
      elemen('daftar-n').value = tombol.dataset.ukuran;
    });
  }

  elemen('form-uji').addEventListener('submit', jalankanUji);
  elemen('form-cari').addEventListener('submit', cariSiswa);
  elemen('skala-log').addEventListener('change', gambarGrafik);
  elemen('nomor-halaman').addEventListener('click', event => {
    const tombol = event.target.closest('[data-halaman]');
    if (tombol) {
      tampilkanHalaman(Number(tombol.dataset.halaman));
    }
  });

  // Grafik digambar ulang setiap ukurannya berubah
  new ResizeObserver(gambarGrafik).observe(elemen('grafik'));

  tampilkanHalaman(0);
  gambarGrafik();
});

// Dataset Students Performance in Exams (Kaggle), hanya kolom yang dipakai aplikasi.
// Urutan kolom: id, gender, math, reading, writing, test preparation course
const DATA_SISWA = [
  ['S0001', 'F', 72, 72, 74, 'none'],
  ['S0002', 'F', 69, 90, 88, 'completed'],
  ['S0003', 'F', 90, 95, 93, 'none'],
  ['S0004', 'M', 47, 57, 44, 'none'],
  ['S0005', 'M', 76, 78, 75, 'none'],
  ['S0006', 'F', 71, 83, 78, 'none'],
  ['S0007', 'F', 88, 95, 92, 'completed'],
  ['S0008', 'M', 40, 43, 39, 'none'],
  ['S0009', 'M', 64, 64, 67, 'completed'],
  ['S0010', 'F', 38, 60, 50, 'none'],
  ['S0011', 'M', 58, 54, 52, 'none'],
  ['S0012', 'M', 40, 52, 43, 'none'],
  ['S0013', 'F', 65, 81, 73, 'none'],
  ['S0014', 'M', 78, 72, 70, 'completed'],
  ['S0015', 'F', 50, 53, 58, 'none'],
  ['S0016', 'F', 69, 75, 78, 'none'],
  ['S0017', 'M', 88, 89, 86, 'none'],
  ['S0018', 'F', 18, 32, 28, 'none'],
  ['S0019', 'M', 46, 42, 46, 'completed'],
  ['S0020', 'F', 54, 58, 61, 'none'],
  ['S0021', 'M', 66, 69, 63, 'none'],
  ['S0022', 'F', 65, 75, 70, 'completed'],
  ['S0023', 'M', 44, 54, 53, 'none'],
  ['S0024', 'F', 69, 73, 73, 'none'],
  ['S0025', 'M', 74, 71, 80, 'completed'],
  ['S0026', 'M', 73, 74, 72, 'none'],
  ['S0027', 'M', 69, 54, 55, 'none'],
  ['S0028', 'F', 67, 69, 75, 'none'],
  ['S0029', 'M', 70, 70, 65, 'none'],
  ['S0030', 'F', 62, 70, 75, 'none'],
  ['S0031', 'F', 69, 74, 74, 'none'],
  ['S0032', 'F', 63, 65, 61, 'none'],
  ['S0033', 'F', 56, 72, 65, 'none'],
  ['S0034', 'M', 40, 42, 38, 'none'],
  ['S0035', 'M', 97, 87, 82, 'none'],
  ['S0036', 'M', 81, 81, 79, 'completed'],
  ['S0037', 'F', 74, 81, 83, 'none'],
  ['S0038', 'F', 50, 64, 59, 'none'],
  ['S0039', 'F', 75, 90, 88, 'completed'],
  ['S0040', 'M', 57, 56, 57, 'none'],
  ['S0041', 'M', 55, 61, 54, 'none'],
  ['S0042', 'F', 58, 73, 68, 'none'],
  ['S0043', 'F', 53, 58, 65, 'none'],
  ['S0044', 'M', 59, 65, 66, 'completed'],
  ['S0045', 'F', 50, 56, 54, 'none'],
  ['S0046', 'M', 65, 54, 57, 'none'],
  ['S0047', 'F', 55, 65, 62, 'completed'],
  ['S0048', 'F', 66, 71, 76, 'none'],
  ['S0049', 'F', 57, 74, 76, 'completed'],
  ['S0050', 'M', 82, 84, 82, 'completed'],
  ['S0051', 'M', 53, 55, 48, 'none'],
  ['S0052', 'M', 77, 69, 68, 'completed'],
  ['S0053', 'M', 53, 44, 42, 'none'],
  ['S0054', 'M', 88, 78, 75, 'none'],
  ['S0055', 'F', 71, 84, 87, 'completed'],
  ['S0056', 'F', 33, 41, 43, 'none'],
  ['S0057', 'F', 82, 85, 86, 'completed'],
  ['S0058', 'M', 52, 55, 49, 'none'],
  ['S0059', 'M', 58, 59, 58, 'completed'],
  ['S0060', 'F', 0, 17, 10, 'none'],
  ['S0061', 'M', 79, 74, 72, 'completed'],
  ['S0062', 'M', 39, 39, 34, 'none'],
  ['S0063', 'M', 62, 61, 55, 'none'],
  ['S0064', 'F', 69, 80, 71, 'none'],
  ['S0065', 'F', 59, 58, 59, 'none'],
  ['S0066', 'M', 67, 64, 61, 'none'],
  ['S0067', 'M', 45, 37, 37, 'none'],
  ['S0068', 'F', 60, 72, 74, 'none'],
  ['S0069', 'M', 61, 58, 56, 'none'],
  ['S0070', 'F', 39, 64, 57, 'none'],
  ['S0071', 'F', 58, 63, 73, 'completed'],
  ['S0072', 'M', 63, 55, 63, 'completed'],
  ['S0073', 'F', 41, 51, 48, 'none'],
  ['S0074', 'M', 61, 57, 56, 'none'],
  ['S0075', 'M', 49, 49, 41, 'none'],
  ['S0076', 'M', 44, 41, 38, 'none'],
  ['S0077', 'M', 30, 26, 22, 'none'],
  ['S0078', 'M', 80, 78, 81, 'completed'],
  ['S0079', 'F', 61, 74, 72, 'completed'],
  ['S0080', 'F', 62, 68, 68, 'none'],
  ['S0081', 'F', 47, 49, 50, 'none'],
  ['S0082', 'M', 49, 45, 45, 'none'],
  ['S0083', 'M', 50, 47, 54, 'completed'],
  ['S0084', 'M', 72, 64, 63, 'none'],
  ['S0085', 'M', 42, 39, 34, 'none'],
  ['S0086', 'F', 73, 80, 82, 'none'],
  ['S0087', 'F', 76, 83, 88, 'none'],
  ['S0088', 'F', 71, 71, 74, 'none'],
  ['S0089', 'F', 58, 70, 67, 'none'],
  ['S0090', 'F', 73, 86, 82, 'none'],
  ['S0091', 'F', 65, 72, 74, 'none'],
  ['S0092', 'M', 27, 34, 36, 'none'],
  ['S0093', 'M', 71, 79, 71, 'none'],
  ['S0094', 'M', 43, 45, 50, 'completed'],
  ['S0095', 'F', 79, 86, 92, 'none'],
  ['S0096', 'M', 78, 81, 82, 'completed'],
  ['S0097', 'M', 65, 66, 62, 'completed'],
  ['S0098', 'F', 63, 72, 70, 'completed'],
  ['S0099', 'F', 58, 67, 62, 'none'],
  ['S0100', 'F', 65, 67, 62, 'none'],
  ['S0101', 'M', 79, 67, 67, 'none'],
  ['S0102', 'M', 68, 74, 74, 'completed'],
  ['S0103', 'F', 85, 91, 89, 'none'],
  ['S0104', 'M', 60, 44, 47, 'completed'],
  ['S0105', 'M', 98, 86, 90, 'completed'],
  ['S0106', 'F', 58, 67, 72, 'none'],
  ['S0107', 'F', 87, 100, 100, 'none'],
  ['S0108', 'M', 66, 63, 64, 'completed'],
  ['S0109', 'F', 52, 76, 70, 'none'],
  ['S0110', 'F', 70, 64, 72, 'none'],
  ['S0111', 'F', 77, 89, 98, 'completed'],
  ['S0112', 'M', 62, 55, 49, 'none'],
  ['S0113', 'M', 54, 53, 47, 'none'],
  ['S0114', 'F', 51, 58, 54, 'none'],
  ['S0115', 'F', 99, 100, 100, 'completed'],
  ['S0116', 'M', 84, 77, 74, 'none'],
  ['S0117', 'F', 75, 85, 82, 'none'],
  ['S0118', 'F', 78, 82, 79, 'none'],
  ['S0119', 'F', 51, 63, 61, 'none'],
  ['S0120', 'F', 55, 69, 65, 'none'],
  ['S0121', 'F', 79, 92, 89, 'completed'],
  ['S0122', 'M', 91, 89, 92, 'completed'],
  ['S0123', 'F', 88, 93, 93, 'completed'],
  ['S0124', 'M', 63, 57, 56, 'none'],
  ['S0125', 'M', 83, 80, 73, 'none'],
  ['S0126', 'F', 87, 95, 86, 'none'],
  ['S0127', 'M', 72, 68, 67, 'none'],
  ['S0128', 'M', 65, 77, 74, 'completed'],
  ['S0129', 'M', 82, 82, 74, 'none'],
  ['S0130', 'F', 51, 49, 51, 'none'],
  ['S0131', 'M', 89, 84, 82, 'none'],
  ['S0132', 'M', 53, 37, 40, 'completed'],
  ['S0133', 'M', 87, 74, 70, 'completed'],
  ['S0134', 'F', 75, 81, 84, 'completed'],
  ['S0135', 'M', 74, 79, 75, 'completed'],
  ['S0136', 'M', 58, 55, 48, 'none'],
  ['S0137', 'M', 51, 54, 41, 'completed'],
  ['S0138', 'M', 70, 55, 56, 'none'],
  ['S0139', 'F', 59, 66, 67, 'none'],
  ['S0140', 'M', 71, 61, 69, 'completed'],
  ['S0141', 'F', 76, 72, 71, 'none'],
  ['S0142', 'F', 59, 62, 64, 'none'],
  ['S0143', 'F', 42, 55, 54, 'completed'],
  ['S0144', 'M', 57, 43, 47, 'none'],
  ['S0145', 'M', 88, 73, 78, 'none'],
  ['S0146', 'F', 22, 39, 33, 'none'],
  ['S0147', 'M', 88, 84, 75, 'none'],
  ['S0148', 'M', 73, 68, 66, 'none'],
  ['S0149', 'F', 68, 75, 81, 'completed'],
  ['S0150', 'M', 100, 100, 93, 'completed'],
  ['S0151', 'M', 62, 67, 69, 'completed'],
  ['S0152', 'M', 77, 67, 68, 'none'],
  ['S0153', 'F', 59, 70, 66, 'completed'],
  ['S0154', 'M', 54, 49, 47, 'none'],
  ['S0155', 'M', 62, 67, 61, 'none'],
  ['S0156', 'F', 70, 89, 88, 'completed'],
  ['S0157', 'F', 66, 74, 78, 'completed'],
  ['S0158', 'M', 60, 60, 60, 'none'],
  ['S0159', 'F', 61, 86, 87, 'completed'],
  ['S0160', 'M', 66, 62, 64, 'none'],
  ['S0161', 'M', 82, 78, 74, 'completed'],
  ['S0162', 'F', 75, 88, 85, 'completed'],
  ['S0163', 'M', 49, 53, 52, 'none'],
  ['S0164', 'M', 52, 53, 49, 'none'],
  ['S0165', 'F', 81, 92, 91, 'none'],
  ['S0166', 'F', 96, 100, 100, 'completed'],
  ['S0167', 'M', 53, 51, 51, 'completed'],
  ['S0168', 'F', 58, 76, 78, 'completed'],
  ['S0169', 'F', 68, 83, 78, 'completed'],
  ['S0170', 'F', 67, 75, 70, 'completed'],
  ['S0171', 'M', 72, 73, 74, 'completed'],
  ['S0172', 'M', 94, 88, 78, 'none'],
  ['S0173', 'F', 79, 86, 81, 'none'],
  ['S0174', 'F', 63, 67, 70, 'none'],
  ['S0175', 'F', 43, 51, 54, 'completed'],
  ['S0176', 'F', 81, 91, 87, 'completed'],
  ['S0177', 'F', 46, 54, 58, 'completed'],
  ['S0178', 'F', 71, 77, 77, 'completed'],
  ['S0179', 'F', 52, 70, 62, 'completed'],
  ['S0180', 'F', 97, 100, 100, 'completed'],
  ['S0181', 'M', 62, 68, 75, 'completed'],
  ['S0182', 'F', 46, 64, 66, 'none'],
  ['S0183', 'F', 50, 50, 47, 'none'],
  ['S0184', 'F', 65, 69, 70, 'none'],
  ['S0185', 'M', 45, 52, 49, 'completed'],
  ['S0186', 'M', 65, 67, 65, 'completed'],
  ['S0187', 'M', 80, 76, 65, 'none'],
  ['S0188', 'M', 62, 66, 68, 'completed'],
  ['S0189', 'M', 48, 52, 45, 'none'],
  ['S0190', 'F', 77, 88, 87, 'none'],
  ['S0191', 'F', 66, 65, 69, 'none'],
  ['S0192', 'M', 76, 83, 79, 'completed'],
  ['S0193', 'F', 62, 64, 66, 'none'],
  ['S0194', 'M', 77, 62, 62, 'completed'],
  ['S0195', 'F', 69, 84, 85, 'completed'],
  ['S0196', 'M', 61, 55, 52, 'none'],
  ['S0197', 'M', 59, 69, 65, 'completed'],
  ['S0198', 'M', 55, 56, 51, 'none'],
  ['S0199', 'F', 45, 53, 55, 'none'],
  ['S0200', 'F', 78, 79, 76, 'none'],
  ['S0201', 'F', 67, 84, 86, 'completed'],
  ['S0202', 'F', 65, 81, 77, 'none'],
  ['S0203', 'M', 69, 77, 69, 'none'],
  ['S0204', 'F', 57, 69, 68, 'none'],
  ['S0205', 'M', 59, 41, 42, 'none'],
  ['S0206', 'M', 74, 71, 78, 'completed'],
  ['S0207', 'M', 82, 62, 62, 'none'],
  ['S0208', 'M', 81, 80, 76, 'completed'],
  ['S0209', 'F', 74, 81, 76, 'none'],
  ['S0210', 'F', 58, 61, 66, 'none'],
  ['S0211', 'M', 80, 79, 79, 'completed'],
  ['S0212', 'M', 35, 28, 27, 'none'],
  ['S0213', 'F', 42, 62, 60, 'none'],
  ['S0214', 'M', 60, 51, 56, 'completed'],
  ['S0215', 'M', 87, 91, 81, 'completed'],
  ['S0216', 'M', 84, 83, 75, 'completed'],
  ['S0217', 'F', 83, 86, 88, 'completed'],
  ['S0218', 'F', 34, 42, 39, 'none'],
  ['S0219', 'M', 66, 77, 70, 'none'],
  ['S0220', 'M', 61, 56, 56, 'completed'],
  ['S0221', 'F', 56, 68, 74, 'completed'],
  ['S0222', 'M', 87, 85, 73, 'none'],
  ['S0223', 'F', 55, 65, 62, 'none'],
  ['S0224', 'M', 86, 80, 75, 'none'],
  ['S0225', 'F', 52, 66, 73, 'completed'],
  ['S0226', 'F', 45, 56, 54, 'none'],
  ['S0227', 'F', 72, 72, 71, 'none'],
  ['S0228', 'M', 57, 50, 54, 'none'],
  ['S0229', 'M', 68, 72, 64, 'none'],
  ['S0230', 'F', 88, 95, 94, 'completed'],
  ['S0231', 'M', 76, 64, 66, 'none'],
  ['S0232', 'M', 46, 43, 42, 'none'],
  ['S0233', 'F', 67, 86, 83, 'none'],
  ['S0234', 'M', 92, 87, 78, 'none'],
  ['S0235', 'M', 83, 82, 84, 'completed'],
  ['S0236', 'M', 80, 75, 77, 'none'],
  ['S0237', 'M', 63, 66, 67, 'none'],
  ['S0238', 'F', 64, 60, 74, 'completed'],
  ['S0239', 'M', 54, 52, 51, 'none'],
  ['S0240', 'M', 84, 80, 80, 'none'],
  ['S0241', 'M', 73, 68, 66, 'completed'],
  ['S0242', 'F', 80, 83, 83, 'none'],
  ['S0243', 'F', 56, 52, 55, 'none'],
  ['S0244', 'M', 59, 51, 43, 'none'],
  ['S0245', 'M', 75, 74, 69, 'none'],
  ['S0246', 'M', 85, 76, 71, 'none'],
  ['S0247', 'M', 89, 76, 74, 'none'],
  ['S0248', 'F', 58, 70, 68, 'completed'],
  ['S0249', 'F', 65, 64, 62, 'none'],
  ['S0250', 'M', 68, 60, 53, 'none'],
  ['S0251', 'M', 47, 49, 49, 'completed'],
  ['S0252', 'F', 71, 83, 83, 'none'],
  ['S0253', 'F', 60, 70, 70, 'completed'],
  ['S0254', 'M', 80, 80, 72, 'none'],
  ['S0255', 'M', 54, 52, 52, 'none'],
  ['S0256', 'F', 62, 73, 70, 'none'],
  ['S0257', 'F', 64, 73, 68, 'none'],
  ['S0258', 'M', 78, 77, 77, 'completed'],
  ['S0259', 'F', 70, 75, 78, 'none'],
  ['S0260', 'F', 65, 81, 81, 'completed'],
  ['S0261', 'F', 64, 79, 77, 'completed'],
  ['S0262', 'M', 79, 79, 78, 'completed'],
  ['S0263', 'F', 44, 50, 51, 'none'],
  ['S0264', 'F', 99, 93, 90, 'none'],
  ['S0265', 'M', 76, 73, 68, 'none'],
  ['S0266', 'M', 59, 42, 41, 'none'],
  ['S0267', 'F', 63, 75, 81, 'none'],
  ['S0268', 'F', 69, 72, 77, 'none'],
  ['S0269', 'F', 88, 92, 95, 'completed'],
  ['S0270', 'F', 71, 76, 70, 'none'],
  ['S0271', 'M', 69, 63, 61, 'none'],
  ['S0272', 'M', 58, 49, 42, 'none'],
  ['S0273', 'F', 47, 53, 58, 'none'],
  ['S0274', 'F', 65, 70, 71, 'none'],
  ['S0275', 'M', 88, 85, 76, 'completed'],
  ['S0276', 'M', 83, 78, 73, 'none'],
  ['S0277', 'F', 85, 92, 93, 'completed'],
  ['S0278', 'F', 59, 63, 75, 'completed'],
  ['S0279', 'F', 65, 86, 80, 'none'],
  ['S0280', 'M', 73, 56, 57, 'none'],
  ['S0281', 'M', 53, 52, 42, 'none'],
  ['S0282', 'M', 45, 48, 46, 'none'],
  ['S0283', 'F', 73, 79, 84, 'none'],
  ['S0284', 'F', 70, 78, 78, 'completed'],
  ['S0285', 'F', 37, 46, 46, 'none'],
  ['S0286', 'M', 81, 82, 82, 'completed'],
  ['S0287', 'M', 97, 82, 88, 'completed'],
  ['S0288', 'F', 67, 89, 82, 'none'],
  ['S0289', 'M', 88, 75, 76, 'none'],
  ['S0290', 'M', 77, 76, 77, 'completed'],
  ['S0291', 'M', 76, 70, 68, 'none'],
  ['S0292', 'M', 86, 73, 70, 'none'],
  ['S0293', 'M', 63, 60, 57, 'completed'],
  ['S0294', 'F', 65, 73, 75, 'none'],
  ['S0295', 'M', 78, 77, 80, 'completed'],
  ['S0296', 'M', 67, 62, 60, 'none'],
  ['S0297', 'M', 46, 41, 43, 'completed'],
  ['S0298', 'M', 71, 74, 68, 'completed'],
  ['S0299', 'M', 40, 46, 50, 'completed'],
  ['S0300', 'M', 90, 87, 75, 'none'],
  ['S0301', 'M', 81, 78, 81, 'completed'],
  ['S0302', 'M', 56, 54, 52, 'none'],
  ['S0303', 'F', 67, 84, 81, 'completed'],
  ['S0304', 'M', 80, 76, 64, 'none'],
  ['S0305', 'F', 74, 75, 83, 'completed'],
  ['S0306', 'M', 69, 67, 69, 'none'],
  ['S0307', 'M', 99, 87, 81, 'completed'],
  ['S0308', 'M', 51, 52, 44, 'none'],
  ['S0309', 'F', 53, 71, 67, 'none'],
  ['S0310', 'F', 49, 57, 52, 'none'],
  ['S0311', 'F', 73, 76, 80, 'none'],
  ['S0312', 'M', 66, 60, 57, 'none'],
  ['S0313', 'M', 67, 61, 68, 'completed'],
  ['S0314', 'F', 68, 67, 69, 'completed'],
  ['S0315', 'F', 59, 64, 75, 'completed'],
  ['S0316', 'M', 71, 66, 65, 'none'],
  ['S0317', 'F', 77, 82, 91, 'completed'],
  ['S0318', 'M', 83, 72, 78, 'none'],
  ['S0319', 'M', 63, 71, 69, 'none'],
  ['S0320', 'F', 56, 65, 63, 'none'],
  ['S0321', 'F', 67, 79, 84, 'completed'],
  ['S0322', 'F', 75, 86, 79, 'none'],
  ['S0323', 'F', 71, 81, 80, 'none'],
  ['S0324', 'F', 43, 53, 53, 'none'],
  ['S0325', 'F', 41, 46, 43, 'none'],
  ['S0326', 'F', 82, 90, 94, 'none'],
  ['S0327', 'M', 61, 61, 62, 'none'],
  ['S0328', 'M', 28, 23, 19, 'none'],
  ['S0329', 'M', 82, 75, 77, 'completed'],
  ['S0330', 'F', 41, 55, 51, 'none'],
  ['S0331', 'M', 71, 60, 61, 'none'],
  ['S0332', 'M', 47, 37, 35, 'none'],
  ['S0333', 'M', 62, 56, 53, 'completed'],
  ['S0334', 'M', 90, 78, 81, 'none'],
  ['S0335', 'F', 83, 93, 95, 'none'],
  ['S0336', 'F', 61, 68, 66, 'none'],
  ['S0337', 'M', 76, 70, 69, 'completed'],
  ['S0338', 'M', 49, 51, 43, 'none'],
  ['S0339', 'F', 24, 38, 27, 'none'],
  ['S0340', 'F', 35, 55, 60, 'completed'],
  ['S0341', 'M', 58, 61, 52, 'none'],
  ['S0342', 'F', 61, 73, 63, 'none'],
  ['S0343', 'F', 69, 76, 74, 'completed'],
  ['S0344', 'M', 67, 72, 67, 'completed'],
  ['S0345', 'M', 79, 73, 67, 'none'],
  ['S0346', 'F', 72, 80, 75, 'none'],
  ['S0347', 'M', 62, 61, 57, 'none'],
  ['S0348', 'F', 77, 94, 95, 'completed'],
  ['S0349', 'M', 75, 74, 66, 'none'],
  ['S0350', 'M', 87, 74, 76, 'none'],
  ['S0351', 'F', 52, 65, 69, 'none'],
  ['S0352', 'M', 66, 57, 52, 'none'],
  ['S0353', 'F', 63, 78, 80, 'completed'],
  ['S0354', 'F', 46, 58, 57, 'none'],
  ['S0355', 'F', 59, 71, 70, 'none'],
  ['S0356', 'F', 61, 72, 70, 'none'],
  ['S0357', 'M', 63, 61, 61, 'none'],
  ['S0358', 'F', 42, 66, 69, 'completed'],
  ['S0359', 'M', 59, 62, 61, 'none'],
  ['S0360', 'F', 80, 90, 89, 'none'],
  ['S0361', 'F', 58, 62, 59, 'none'],
  ['S0362', 'M', 85, 84, 78, 'completed'],
  ['S0363', 'F', 52, 58, 58, 'none'],
  ['S0364', 'F', 27, 34, 32, 'none'],
  ['S0365', 'M', 59, 60, 58, 'none'],
  ['S0366', 'M', 49, 58, 60, 'completed'],
  ['S0367', 'M', 69, 58, 53, 'completed'],
  ['S0368', 'M', 61, 66, 61, 'none'],
  ['S0369', 'F', 44, 64, 58, 'none'],
  ['S0370', 'F', 73, 84, 85, 'none'],
  ['S0371', 'M', 84, 77, 71, 'none'],
  ['S0372', 'F', 45, 73, 70, 'completed'],
  ['S0373', 'M', 74, 74, 72, 'none'],
  ['S0374', 'F', 82, 97, 96, 'completed'],
  ['S0375', 'F', 59, 70, 73, 'none'],
  ['S0376', 'M', 46, 43, 41, 'none'],
  ['S0377', 'F', 80, 90, 82, 'none'],
  ['S0378', 'F', 85, 95, 100, 'completed'],
  ['S0379', 'F', 71, 83, 77, 'none'],
  ['S0380', 'M', 66, 64, 62, 'none'],
  ['S0381', 'F', 80, 86, 83, 'none'],
  ['S0382', 'M', 87, 100, 95, 'completed'],
  ['S0383', 'M', 79, 81, 71, 'none'],
  ['S0384', 'F', 38, 49, 45, 'none'],
  ['S0385', 'F', 38, 43, 43, 'none'],
  ['S0386', 'F', 67, 76, 75, 'none'],
  ['S0387', 'F', 64, 73, 70, 'none'],
  ['S0388', 'F', 57, 78, 67, 'none'],
  ['S0389', 'F', 62, 64, 64, 'none'],
  ['S0390', 'M', 73, 70, 75, 'none'],
  ['S0391', 'M', 73, 67, 59, 'completed'],
  ['S0392', 'F', 77, 68, 77, 'none'],
  ['S0393', 'M', 76, 67, 67, 'none'],
  ['S0394', 'M', 57, 54, 56, 'completed'],
  ['S0395', 'F', 65, 74, 77, 'completed'],
  ['S0396', 'M', 48, 45, 41, 'none'],
  ['S0397', 'F', 50, 67, 63, 'none'],
  ['S0398', 'F', 85, 89, 95, 'none'],
  ['S0399', 'M', 74, 63, 57, 'none'],
  ['S0400', 'M', 60, 59, 54, 'none'],
  ['S0401', 'F', 59, 54, 67, 'completed'],
  ['S0402', 'M', 53, 43, 43, 'none'],
  ['S0403', 'F', 49, 65, 55, 'none'],
  ['S0404', 'F', 88, 99, 100, 'completed'],
  ['S0405', 'F', 54, 59, 62, 'none'],
  ['S0406', 'F', 63, 73, 68, 'none'],
  ['S0407', 'M', 65, 65, 63, 'completed'],
  ['S0408', 'F', 82, 80, 77, 'none'],
  ['S0409', 'F', 52, 57, 56, 'completed'],
  ['S0410', 'M', 87, 84, 85, 'completed'],
  ['S0411', 'F', 70, 71, 74, 'completed'],
  ['S0412', 'M', 84, 83, 78, 'completed'],
  ['S0413', 'M', 71, 66, 60, 'none'],
  ['S0414', 'M', 63, 67, 67, 'completed'],
  ['S0415', 'F', 51, 72, 79, 'completed'],
  ['S0416', 'M', 84, 73, 69, 'none'],
  ['S0417', 'M', 71, 74, 68, 'completed'],
  ['S0418', 'M', 74, 73, 67, 'none'],
  ['S0419', 'M', 68, 59, 62, 'none'],
  ['S0420', 'M', 57, 56, 54, 'completed'],
  ['S0421', 'F', 82, 93, 93, 'completed'],
  ['S0422', 'F', 57, 58, 64, 'completed'],
  ['S0423', 'F', 47, 58, 67, 'completed'],
  ['S0424', 'F', 59, 85, 80, 'completed'],
  ['S0425', 'M', 41, 39, 34, 'none'],
  ['S0426', 'F', 62, 67, 62, 'none'],
  ['S0427', 'M', 86, 83, 86, 'none'],
  ['S0428', 'M', 69, 71, 65, 'none'],
  ['S0429', 'M', 65, 59, 53, 'none'],
  ['S0430', 'M', 68, 63, 54, 'none'],
  ['S0431', 'M', 64, 66, 59, 'none'],
  ['S0432', 'F', 61, 72, 70, 'none'],
  ['S0433', 'M', 61, 56, 55, 'none'],
  ['S0434', 'F', 47, 59, 50, 'none'],
  ['S0435', 'M', 73, 66, 66, 'none'],
  ['S0436', 'M', 50, 48, 53, 'completed'],
  ['S0437', 'M', 75, 68, 64, 'none'],
  ['S0438', 'M', 75, 66, 73, 'none'],
  ['S0439', 'M', 70, 56, 51, 'none'],
  ['S0440', 'M', 89, 88, 82, 'completed'],
  ['S0441', 'F', 67, 81, 79, 'completed'],
  ['S0442', 'F', 78, 81, 80, 'none'],
  ['S0443', 'F', 59, 73, 69, 'none'],
  ['S0444', 'F', 73, 83, 76, 'none'],
  ['S0445', 'M', 79, 82, 73, 'none'],
  ['S0446', 'F', 67, 74, 77, 'completed'],
  ['S0447', 'M', 69, 66, 60, 'none'],
  ['S0448', 'M', 86, 81, 80, 'completed'],
  ['S0449', 'M', 47, 46, 42, 'none'],
  ['S0450', 'M', 81, 73, 72, 'none'],
  ['S0451', 'F', 64, 85, 85, 'completed'],
  ['S0452', 'F', 100, 92, 97, 'none'],
  ['S0453', 'F', 65, 77, 74, 'none'],
  ['S0454', 'M', 65, 58, 49, 'none'],
  ['S0455', 'F', 53, 61, 62, 'none'],
  ['S0456', 'M', 37, 56, 47, 'none'],
  ['S0457', 'F', 79, 89, 89, 'none'],
  ['S0458', 'M', 53, 54, 48, 'none'],
  ['S0459', 'F', 100, 100, 100, 'none'],
  ['S0460', 'M', 72, 65, 68, 'completed'],
  ['S0461', 'M', 53, 58, 55, 'none'],
  ['S0462', 'M', 54, 54, 45, 'none'],
  ['S0463', 'F', 71, 70, 76, 'none'],
  ['S0464', 'F', 77, 90, 91, 'none'],
  ['S0465', 'M', 75, 58, 62, 'completed'],
  ['S0466', 'F', 84, 87, 91, 'none'],
  ['S0467', 'F', 26, 31, 38, 'none'],
  ['S0468', 'M', 72, 67, 65, 'completed'],
  ['S0469', 'F', 77, 88, 85, 'completed'],
  ['S0470', 'M', 91, 74, 76, 'none'],
  ['S0471', 'F', 83, 85, 90, 'completed'],
  ['S0472', 'F', 63, 69, 74, 'none'],
  ['S0473', 'F', 68, 86, 84, 'completed'],
  ['S0474', 'F', 59, 67, 61, 'none'],
  ['S0475', 'F', 90, 90, 91, 'completed'],
  ['S0476', 'F', 71, 76, 83, 'completed'],
  ['S0477', 'M', 76, 62, 66, 'completed'],
  ['S0478', 'M', 80, 68, 72, 'none'],
  ['S0479', 'F', 55, 64, 70, 'none'],
  ['S0480', 'M', 76, 71, 67, 'none'],
  ['S0481', 'M', 73, 71, 68, 'completed'],
  ['S0482', 'F', 52, 59, 56, 'none'],
  ['S0483', 'M', 68, 68, 61, 'none'],
  ['S0484', 'M', 59, 52, 46, 'none'],
  ['S0485', 'F', 49, 52, 54, 'none'],
  ['S0486', 'M', 70, 74, 71, 'none'],
  ['S0487', 'M', 61, 47, 56, 'none'],
  ['S0488', 'F', 60, 75, 74, 'none'],
  ['S0489', 'M', 64, 53, 57, 'completed'],
  ['S0490', 'M', 79, 82, 82, 'completed'],
  ['S0491', 'F', 65, 85, 76, 'none'],
  ['S0492', 'F', 64, 64, 70, 'none'],
  ['S0493', 'F', 83, 83, 90, 'none'],
  ['S0494', 'F', 81, 88, 90, 'none'],
  ['S0495', 'F', 54, 64, 68, 'none'],
  ['S0496', 'M', 68, 64, 66, 'completed'],
  ['S0497', 'F', 54, 48, 52, 'none'],
  ['S0498', 'F', 59, 78, 76, 'completed'],
  ['S0499', 'F', 66, 69, 68, 'none'],
  ['S0500', 'M', 76, 71, 72, 'none'],
  ['S0501', 'F', 74, 79, 82, 'none'],
  ['S0502', 'F', 94, 87, 92, 'completed'],
  ['S0503', 'M', 63, 61, 54, 'none'],
  ['S0504', 'F', 95, 89, 92, 'completed'],
  ['S0505', 'F', 40, 59, 54, 'none'],
  ['S0506', 'F', 82, 82, 80, 'none'],
  ['S0507', 'M', 68, 70, 66, 'none'],
  ['S0508', 'M', 55, 59, 54, 'none'],
  ['S0509', 'M', 79, 78, 77, 'none'],
  ['S0510', 'F', 86, 92, 87, 'none'],
  ['S0511', 'M', 76, 71, 73, 'none'],
  ['S0512', 'M', 64, 50, 43, 'none'],
  ['S0513', 'M', 62, 49, 52, 'none'],
  ['S0514', 'F', 54, 61, 62, 'completed'],
  ['S0515', 'F', 77, 97, 94, 'completed'],
  ['S0516', 'F', 76, 87, 85, 'completed'],
  ['S0517', 'F', 74, 89, 84, 'none'],
  ['S0518', 'F', 66, 74, 73, 'completed'],
  ['S0519', 'F', 66, 78, 78, 'completed'],
  ['S0520', 'F', 67, 78, 79, 'completed'],
  ['S0521', 'M', 71, 49, 52, 'none'],
  ['S0522', 'F', 91, 86, 84, 'none'],
  ['S0523', 'M', 69, 58, 57, 'none'],
  ['S0524', 'M', 54, 59, 50, 'none'],
  ['S0525', 'M', 53, 52, 49, 'completed'],
  ['S0526', 'M', 68, 60, 59, 'none'],
  ['S0527', 'M', 56, 61, 60, 'completed'],
  ['S0528', 'F', 36, 53, 43, 'none'],
  ['S0529', 'F', 29, 41, 47, 'none'],
  ['S0530', 'F', 62, 74, 70, 'none'],
  ['S0531', 'F', 68, 67, 73, 'completed'],
  ['S0532', 'F', 47, 54, 53, 'none'],
  ['S0533', 'M', 62, 61, 58, 'completed'],
  ['S0534', 'F', 79, 88, 94, 'completed'],
  ['S0535', 'M', 73, 69, 68, 'completed'],
  ['S0536', 'F', 66, 83, 83, 'completed'],
  ['S0537', 'M', 51, 60, 58, 'completed'],
  ['S0538', 'F', 51, 66, 62, 'none'],
  ['S0539', 'M', 85, 66, 71, 'completed'],
  ['S0540', 'M', 97, 92, 86, 'completed'],
  ['S0541', 'M', 75, 69, 68, 'completed'],
  ['S0542', 'M', 79, 82, 80, 'completed'],
  ['S0543', 'F', 81, 77, 79, 'none'],
  ['S0544', 'F', 82, 95, 89, 'none'],
  ['S0545', 'F', 64, 63, 66, 'none'],
  ['S0546', 'M', 78, 83, 80, 'completed'],
  ['S0547', 'F', 92, 100, 97, 'completed'],
  ['S0548', 'M', 72, 67, 64, 'completed'],
  ['S0549', 'F', 62, 67, 64, 'none'],
  ['S0550', 'M', 79, 72, 69, 'none'],
  ['S0551', 'M', 79, 76, 65, 'none'],
  ['S0552', 'M', 87, 90, 88, 'completed'],
  ['S0553', 'F', 40, 48, 50, 'none'],
  ['S0554', 'M', 77, 62, 64, 'none'],
  ['S0555', 'M', 53, 45, 40, 'none'],
  ['S0556', 'F', 32, 39, 33, 'none'],
  ['S0557', 'F', 55, 72, 79, 'completed'],
  ['S0558', 'M', 61, 67, 66, 'none'],
  ['S0559', 'F', 53, 70, 70, 'none'],
  ['S0560', 'M', 73, 66, 62, 'none'],
  ['S0561', 'F', 74, 75, 79, 'completed'],
  ['S0562', 'F', 63, 74, 74, 'none'],
  ['S0563', 'M', 96, 90, 92, 'completed'],
  ['S0564', 'F', 63, 80, 80, 'completed'],
  ['S0565', 'M', 48, 51, 46, 'none'],
  ['S0566', 'M', 48, 43, 45, 'none'],
  ['S0567', 'F', 92, 100, 100, 'completed'],
  ['S0568', 'F', 61, 71, 78, 'completed'],
  ['S0569', 'M', 63, 48, 47, 'none'],
  ['S0570', 'M', 68, 68, 67, 'none'],
  ['S0571', 'M', 71, 75, 70, 'completed'],
  ['S0572', 'M', 91, 96, 92, 'none'],
  ['S0573', 'F', 53, 62, 56, 'none'],
  ['S0574', 'F', 50, 66, 64, 'completed'],
  ['S0575', 'F', 74, 81, 71, 'none'],
  ['S0576', 'M', 40, 55, 53, 'completed'],
  ['S0577', 'M', 61, 51, 52, 'completed'],
  ['S0578', 'F', 81, 91, 89, 'none'],
  ['S0579', 'F', 48, 56, 58, 'completed'],
  ['S0580', 'F', 53, 61, 68, 'none'],
  ['S0581', 'F', 81, 97, 96, 'none'],
  ['S0582', 'F', 77, 79, 80, 'none'],
  ['S0583', 'F', 63, 73, 78, 'none'],
  ['S0584', 'F', 73, 75, 80, 'completed'],
  ['S0585', 'F', 69, 77, 77, 'none'],
  ['S0586', 'F', 65, 76, 76, 'none'],
  ['S0587', 'F', 55, 73, 73, 'none'],
  ['S0588', 'F', 44, 63, 62, 'none'],
  ['S0589', 'F', 54, 64, 65, 'none'],
  ['S0590', 'F', 48, 66, 65, 'none'],
  ['S0591', 'M', 58, 57, 54, 'none'],
  ['S0592', 'M', 71, 62, 50, 'none'],
  ['S0593', 'M', 68, 68, 64, 'none'],
  ['S0594', 'F', 74, 76, 73, 'none'],
  ['S0595', 'F', 92, 100, 99, 'completed'],
  ['S0596', 'F', 56, 79, 72, 'completed'],
  ['S0597', 'M', 30, 24, 15, 'none'],
  ['S0598', 'M', 53, 54, 48, 'none'],
  ['S0599', 'F', 69, 77, 73, 'none'],
  ['S0600', 'F', 65, 82, 81, 'none'],
  ['S0601', 'F', 54, 60, 63, 'none'],
  ['S0602', 'F', 29, 29, 30, 'none'],
  ['S0603', 'F', 76, 78, 80, 'none'],
  ['S0604', 'M', 60, 57, 51, 'none'],
  ['S0605', 'M', 84, 89, 90, 'completed'],
  ['S0606', 'M', 75, 72, 62, 'none'],
  ['S0607', 'F', 85, 84, 82, 'none'],
  ['S0608', 'F', 40, 58, 54, 'none'],
  ['S0609', 'F', 61, 64, 62, 'none'],
  ['S0610', 'F', 58, 63, 65, 'none'],
  ['S0611', 'M', 69, 60, 63, 'completed'],
  ['S0612', 'F', 58, 59, 66, 'none'],
  ['S0613', 'M', 94, 90, 91, 'completed'],
  ['S0614', 'F', 65, 77, 74, 'none'],
  ['S0615', 'F', 82, 93, 93, 'none'],
  ['S0616', 'F', 60, 68, 72, 'none'],
  ['S0617', 'F', 37, 45, 38, 'none'],
  ['S0618', 'M', 88, 78, 83, 'none'],
  ['S0619', 'M', 95, 81, 84, 'none'],
  ['S0620', 'M', 65, 73, 68, 'completed'],
  ['S0621', 'F', 35, 61, 54, 'none'],
  ['S0622', 'M', 62, 63, 56, 'none'],
  ['S0623', 'M', 58, 51, 52, 'completed'],
  ['S0624', 'M', 100, 96, 86, 'completed'],
  ['S0625', 'F', 61, 58, 62, 'none'],
  ['S0626', 'M', 100, 97, 99, 'completed'],
  ['S0627', 'M', 69, 70, 63, 'completed'],
  ['S0628', 'M', 61, 48, 46, 'none'],
  ['S0629', 'M', 49, 57, 46, 'none'],
  ['S0630', 'F', 44, 51, 55, 'completed'],
  ['S0631', 'M', 67, 64, 70, 'none'],
  ['S0632', 'M', 79, 60, 65, 'none'],
  ['S0633', 'F', 66, 74, 81, 'completed'],
  ['S0634', 'F', 75, 88, 85, 'none'],
  ['S0635', 'M', 84, 84, 80, 'none'],
  ['S0636', 'M', 71, 74, 64, 'none'],
  ['S0637', 'F', 67, 80, 81, 'completed'],
  ['S0638', 'F', 80, 92, 88, 'completed'],
  ['S0639', 'M', 86, 76, 74, 'none'],
  ['S0640', 'F', 76, 74, 73, 'none'],
  ['S0641', 'M', 41, 52, 51, 'none'],
  ['S0642', 'F', 74, 88, 90, 'completed'],
  ['S0643', 'F', 72, 81, 79, 'none'],
  ['S0644', 'F', 74, 79, 80, 'completed'],
  ['S0645', 'M', 70, 65, 60, 'none'],
  ['S0646', 'F', 65, 81, 81, 'completed'],
  ['S0647', 'F', 59, 70, 65, 'none'],
  ['S0648', 'F', 64, 62, 68, 'none'],
  ['S0649', 'F', 50, 53, 55, 'none'],
  ['S0650', 'F', 69, 79, 81, 'completed'],
  ['S0651', 'M', 51, 56, 53, 'completed'],
  ['S0652', 'F', 68, 80, 76, 'completed'],
  ['S0653', 'F', 85, 86, 98, 'completed'],
  ['S0654', 'F', 65, 70, 74, 'completed'],
  ['S0655', 'F', 73, 79, 79, 'none'],
  ['S0656', 'F', 62, 67, 67, 'none'],
  ['S0657', 'M', 77, 67, 64, 'none'],
  ['S0658', 'M', 69, 66, 61, 'none'],
  ['S0659', 'F', 43, 60, 58, 'none'],
  ['S0660', 'M', 90, 87, 85, 'none'],
  ['S0661', 'M', 74, 77, 73, 'none'],
  ['S0662', 'M', 73, 66, 63, 'none'],
  ['S0663', 'F', 55, 71, 69, 'none'],
  ['S0664', 'F', 65, 69, 67, 'none'],
  ['S0665', 'M', 80, 63, 63, 'none'],
  ['S0666', 'F', 50, 60, 60, 'completed'],
  ['S0667', 'F', 63, 73, 71, 'completed'],
  ['S0668', 'F', 77, 85, 87, 'none'],
  ['S0669', 'M', 73, 74, 61, 'none'],
  ['S0670', 'M', 81, 72, 77, 'completed'],
  ['S0671', 'F', 66, 76, 68, 'none'],
  ['S0672', 'M', 52, 57, 50, 'none'],
  ['S0673', 'F', 69, 78, 76, 'none'],
  ['S0674', 'F', 65, 84, 84, 'completed'],
  ['S0675', 'F', 69, 77, 78, 'completed'],
  ['S0676', 'F', 50, 64, 66, 'completed'],
  ['S0677', 'F', 73, 78, 76, 'completed'],
  ['S0678', 'F', 70, 82, 76, 'completed'],
  ['S0679', 'M', 81, 75, 78, 'none'],
  ['S0680', 'M', 63, 61, 60, 'none'],
  ['S0681', 'F', 67, 72, 74, 'none'],
  ['S0682', 'M', 60, 68, 60, 'none'],
  ['S0683', 'M', 62, 55, 54, 'none'],
  ['S0684', 'F', 29, 40, 44, 'completed'],
  ['S0685', 'M', 62, 66, 68, 'completed'],
  ['S0686', 'F', 94, 99, 100, 'completed'],
  ['S0687', 'M', 85, 75, 68, 'completed'],
  ['S0688', 'M', 77, 78, 73, 'none'],
  ['S0689', 'M', 53, 58, 44, 'none'],
  ['S0690', 'M', 93, 90, 83, 'none'],
  ['S0691', 'F', 49, 53, 53, 'none'],
  ['S0692', 'F', 73, 76, 78, 'none'],
  ['S0693', 'F', 66, 74, 81, 'completed'],
  ['S0694', 'F', 77, 77, 73, 'none'],
  ['S0695', 'F', 49, 63, 56, 'none'],
  ['S0696', 'F', 79, 89, 86, 'none'],
  ['S0697', 'F', 75, 82, 90, 'completed'],
  ['S0698', 'F', 59, 72, 70, 'none'],
  ['S0699', 'F', 57, 78, 79, 'completed'],
  ['S0700', 'M', 66, 66, 59, 'none'],
  ['S0701', 'F', 79, 81, 82, 'completed'],
  ['S0702', 'F', 57, 67, 72, 'none'],
  ['S0703', 'M', 87, 84, 87, 'completed'],
  ['S0704', 'F', 63, 64, 67, 'none'],
  ['S0705', 'F', 59, 63, 64, 'completed'],
  ['S0706', 'M', 62, 72, 65, 'none'],
  ['S0707', 'M', 46, 34, 36, 'none'],
  ['S0708', 'M', 66, 59, 52, 'none'],
  ['S0709', 'M', 89, 87, 79, 'none'],
  ['S0710', 'F', 42, 61, 58, 'completed'],
  ['S0711', 'M', 93, 84, 90, 'completed'],
  ['S0712', 'F', 80, 85, 85, 'completed'],
  ['S0713', 'F', 98, 100, 99, 'none'],
  ['S0714', 'M', 81, 81, 84, 'none'],
  ['S0715', 'F', 60, 70, 74, 'completed'],
  ['S0716', 'F', 76, 94, 87, 'completed'],
  ['S0717', 'M', 73, 78, 72, 'completed'],
  ['S0718', 'F', 96, 96, 99, 'completed'],
  ['S0719', 'F', 76, 76, 74, 'none'],
  ['S0720', 'M', 91, 73, 80, 'completed'],
  ['S0721', 'F', 62, 72, 70, 'none'],
  ['S0722', 'M', 55, 59, 59, 'completed'],
  ['S0723', 'F', 74, 90, 88, 'completed'],
  ['S0724', 'M', 50, 48, 42, 'none'],
  ['S0725', 'M', 47, 43, 41, 'none'],
  ['S0726', 'M', 81, 74, 71, 'completed'],
  ['S0727', 'F', 65, 75, 77, 'completed'],
  ['S0728', 'M', 68, 51, 57, 'completed'],
  ['S0729', 'F', 73, 92, 84, 'none'],
  ['S0730', 'M', 53, 39, 37, 'none'],
  ['S0731', 'F', 68, 77, 80, 'completed'],
  ['S0732', 'M', 55, 46, 43, 'none'],
  ['S0733', 'F', 87, 89, 94, 'completed'],
  ['S0734', 'M', 55, 47, 44, 'none'],
  ['S0735', 'F', 53, 58, 57, 'none'],
  ['S0736', 'M', 67, 57, 59, 'none'],
  ['S0737', 'M', 92, 79, 84, 'none'],
  ['S0738', 'F', 53, 66, 73, 'completed'],
  ['S0739', 'M', 81, 71, 73, 'none'],
  ['S0740', 'M', 61, 60, 55, 'none'],
  ['S0741', 'M', 80, 73, 72, 'none'],
  ['S0742', 'F', 37, 57, 56, 'none'],
  ['S0743', 'F', 81, 84, 82, 'none'],
  ['S0744', 'F', 59, 73, 72, 'completed'],
  ['S0745', 'M', 55, 55, 47, 'none'],
  ['S0746', 'M', 72, 79, 74, 'none'],
  ['S0747', 'M', 69, 75, 71, 'none'],
  ['S0748', 'M', 69, 64, 68, 'none'],
  ['S0749', 'F', 50, 60, 59, 'none'],
  ['S0750', 'M', 87, 84, 86, 'completed'],
  ['S0751', 'M', 71, 69, 68, 'completed'],
  ['S0752', 'M', 68, 72, 65, 'none'],
  ['S0753', 'M', 79, 77, 75, 'completed'],
  ['S0754', 'F', 77, 90, 85, 'completed'],
  ['S0755', 'M', 58, 55, 53, 'none'],
  ['S0756', 'F', 84, 95, 92, 'none'],
  ['S0757', 'M', 55, 58, 52, 'none'],
  ['S0758', 'M', 70, 68, 72, 'completed'],
  ['S0759', 'F', 52, 59, 65, 'completed'],
  ['S0760', 'M', 69, 77, 77, 'completed'],
  ['S0761', 'F', 53, 72, 64, 'none'],
  ['S0762', 'F', 48, 58, 54, 'none'],
  ['S0763', 'M', 78, 81, 86, 'completed'],
  ['S0764', 'F', 62, 62, 63, 'none'],
  ['S0765', 'M', 60, 63, 59, 'none'],
  ['S0766', 'F', 74, 72, 72, 'none'],
  ['S0767', 'F', 58, 75, 77, 'completed'],
  ['S0768', 'M', 76, 62, 60, 'completed'],
  ['S0769', 'F', 68, 71, 75, 'none'],
  ['S0770', 'M', 58, 60, 57, 'none'],
  ['S0771', 'M', 52, 48, 49, 'none'],
  ['S0772', 'M', 75, 73, 74, 'none'],
  ['S0773', 'F', 52, 67, 72, 'completed'],
  ['S0774', 'F', 62, 78, 79, 'none'],
  ['S0775', 'M', 66, 65, 60, 'none'],
  ['S0776', 'F', 49, 58, 55, 'none'],
  ['S0777', 'F', 66, 72, 70, 'none'],
  ['S0778', 'F', 35, 44, 43, 'none'],
  ['S0779', 'F', 72, 79, 82, 'completed'],
  ['S0780', 'M', 94, 85, 82, 'completed'],
  ['S0781', 'F', 46, 56, 57, 'none'],
  ['S0782', 'F', 77, 90, 84, 'none'],
  ['S0783', 'F', 76, 85, 82, 'completed'],
  ['S0784', 'F', 52, 59, 62, 'completed'],
  ['S0785', 'M', 91, 81, 79, 'completed'],
  ['S0786', 'F', 32, 51, 44, 'completed'],
  ['S0787', 'F', 72, 79, 77, 'none'],
  ['S0788', 'F', 19, 38, 32, 'none'],
  ['S0789', 'M', 68, 65, 61, 'none'],
  ['S0790', 'F', 52, 65, 61, 'none'],
  ['S0791', 'F', 48, 62, 60, 'none'],
  ['S0792', 'F', 60, 66, 70, 'none'],
  ['S0793', 'M', 66, 74, 69, 'none'],
  ['S0794', 'M', 89, 84, 77, 'completed'],
  ['S0795', 'F', 42, 52, 51, 'none'],
  ['S0796', 'F', 57, 68, 73, 'completed'],
  ['S0797', 'M', 70, 70, 70, 'none'],
  ['S0798', 'F', 70, 84, 81, 'none'],
  ['S0799', 'M', 69, 60, 54, 'none'],
  ['S0800', 'F', 52, 55, 57, 'none'],
  ['S0801', 'M', 67, 73, 68, 'completed'],
  ['S0802', 'M', 76, 80, 73, 'completed'],
  ['S0803', 'F', 87, 94, 95, 'none'],
  ['S0804', 'F', 82, 85, 87, 'none'],
  ['S0805', 'F', 73, 76, 78, 'none'],
  ['S0806', 'M', 75, 81, 74, 'none'],
  ['S0807', 'F', 64, 74, 75, 'none'],
  ['S0808', 'F', 41, 45, 40, 'none'],
  ['S0809', 'M', 90, 75, 69, 'none'],
  ['S0810', 'M', 59, 54, 51, 'none'],
  ['S0811', 'M', 51, 31, 36, 'none'],
  ['S0812', 'M', 45, 47, 49, 'none'],
  ['S0813', 'F', 54, 64, 67, 'completed'],
  ['S0814', 'M', 87, 84, 76, 'completed'],
  ['S0815', 'F', 72, 80, 83, 'none'],
  ['S0816', 'M', 94, 86, 87, 'completed'],
  ['S0817', 'F', 45, 59, 64, 'none'],
  ['S0818', 'M', 61, 70, 76, 'completed'],
  ['S0819', 'F', 60, 72, 68, 'none'],
  ['S0820', 'F', 77, 91, 88, 'none'],
  ['S0821', 'F', 85, 90, 92, 'completed'],
  ['S0822', 'F', 78, 90, 93, 'none'],
  ['S0823', 'M', 49, 52, 51, 'completed'],
  ['S0824', 'F', 71, 87, 82, 'none'],
  ['S0825', 'F', 48, 58, 52, 'none'],
  ['S0826', 'M', 62, 67, 58, 'none'],
  ['S0827', 'F', 56, 68, 70, 'completed'],
  ['S0828', 'F', 65, 69, 76, 'none'],
  ['S0829', 'F', 69, 86, 81, 'completed'],
  ['S0830', 'M', 68, 54, 53, 'none'],
  ['S0831', 'F', 61, 60, 57, 'none'],
  ['S0832', 'F', 74, 86, 89, 'completed'],
  ['S0833', 'M', 64, 60, 58, 'none'],
  ['S0834', 'F', 77, 82, 89, 'completed'],
  ['S0835', 'M', 58, 50, 45, 'none'],
  ['S0836', 'F', 60, 64, 74, 'completed'],
  ['S0837', 'M', 73, 64, 57, 'none'],
  ['S0838', 'F', 75, 82, 79, 'completed'],
  ['S0839', 'M', 58, 57, 53, 'completed'],
  ['S0840', 'F', 66, 77, 73, 'none'],
  ['S0841', 'F', 39, 52, 46, 'none'],
  ['S0842', 'M', 64, 58, 51, 'none'],
  ['S0843', 'F', 23, 44, 36, 'completed'],
  ['S0844', 'M', 74, 77, 76, 'completed'],
  ['S0845', 'F', 40, 65, 64, 'completed'],
  ['S0846', 'M', 90, 85, 84, 'none'],
  ['S0847', 'M', 91, 85, 85, 'completed'],
  ['S0848', 'M', 64, 54, 50, 'none'],
  ['S0849', 'F', 59, 72, 68, 'none'],
  ['S0850', 'M', 80, 75, 69, 'none'],
  ['S0851', 'M', 71, 67, 67, 'none'],
  ['S0852', 'F', 61, 68, 63, 'none'],
  ['S0853', 'F', 87, 85, 93, 'none'],
  ['S0854', 'M', 82, 67, 61, 'none'],
  ['S0855', 'M', 62, 64, 55, 'none'],
  ['S0856', 'F', 97, 97, 96, 'none'],
  ['S0857', 'M', 75, 68, 65, 'none'],
  ['S0858', 'F', 65, 79, 81, 'none'],
  ['S0859', 'M', 52, 49, 46, 'completed'],
  ['S0860', 'M', 87, 73, 72, 'none'],
  ['S0861', 'F', 53, 62, 53, 'none'],
  ['S0862', 'F', 81, 86, 87, 'none'],
  ['S0863', 'M', 39, 42, 38, 'completed'],
  ['S0864', 'F', 71, 71, 80, 'completed'],
  ['S0865', 'M', 97, 93, 91, 'none'],
  ['S0866', 'M', 82, 82, 88, 'completed'],
  ['S0867', 'M', 59, 53, 52, 'none'],
  ['S0868', 'M', 61, 42, 41, 'none'],
  ['S0869', 'M', 78, 74, 72, 'completed'],
  ['S0870', 'M', 49, 51, 51, 'none'],
  ['S0871', 'M', 59, 58, 47, 'none'],
  ['S0872', 'F', 70, 72, 76, 'completed'],
  ['S0873', 'M', 82, 84, 78, 'completed'],
  ['S0874', 'M', 90, 90, 82, 'none'],
  ['S0875', 'F', 43, 62, 61, 'none'],
  ['S0876', 'M', 80, 64, 66, 'none'],
  ['S0877', 'M', 81, 82, 84, 'none'],
  ['S0878', 'M', 57, 61, 54, 'none'],
  ['S0879', 'F', 59, 72, 80, 'none'],
  ['S0880', 'F', 64, 76, 74, 'none'],
  ['S0881', 'M', 63, 64, 66, 'completed'],
  ['S0882', 'F', 71, 70, 70, 'completed'],
  ['S0883', 'F', 64, 73, 71, 'none'],
  ['S0884', 'M', 55, 46, 44, 'none'],
  ['S0885', 'F', 51, 51, 54, 'none'],
  ['S0886', 'F', 62, 76, 80, 'completed'],
  ['S0887', 'F', 93, 100, 95, 'completed'],
  ['S0888', 'M', 54, 72, 59, 'none'],
  ['S0889', 'F', 69, 65, 74, 'none'],
  ['S0890', 'M', 44, 51, 48, 'none'],
  ['S0891', 'F', 86, 85, 91, 'completed'],
  ['S0892', 'F', 85, 92, 85, 'none'],
  ['S0893', 'F', 50, 67, 73, 'none'],
  ['S0894', 'M', 88, 74, 75, 'completed'],
  ['S0895', 'F', 59, 62, 69, 'none'],
  ['S0896', 'F', 32, 34, 38, 'none'],
  ['S0897', 'M', 36, 29, 27, 'none'],
  ['S0898', 'F', 63, 78, 79, 'completed'],
  ['S0899', 'M', 67, 54, 63, 'completed'],
  ['S0900', 'F', 65, 78, 82, 'completed'],
  ['S0901', 'M', 85, 84, 89, 'none'],
  ['S0902', 'F', 73, 78, 74, 'none'],
  ['S0903', 'F', 34, 48, 41, 'completed'],
  ['S0904', 'F', 93, 100, 100, 'completed'],
  ['S0905', 'F', 67, 84, 84, 'none'],
  ['S0906', 'M', 88, 77, 77, 'none'],
  ['S0907', 'M', 57, 48, 51, 'none'],
  ['S0908', 'F', 79, 84, 91, 'completed'],
  ['S0909', 'F', 67, 75, 72, 'none'],
  ['S0910', 'M', 70, 64, 70, 'completed'],
  ['S0911', 'M', 50, 42, 48, 'none'],
  ['S0912', 'F', 69, 84, 82, 'none'],
  ['S0913', 'F', 52, 61, 66, 'completed'],
  ['S0914', 'F', 47, 62, 66, 'completed'],
  ['S0915', 'F', 46, 61, 55, 'none'],
  ['S0916', 'F', 68, 70, 66, 'none'],
  ['S0917', 'M', 100, 100, 100, 'completed'],
  ['S0918', 'F', 44, 61, 52, 'none'],
  ['S0919', 'F', 57, 77, 80, 'completed'],
  ['S0920', 'M', 91, 96, 91, 'completed'],
  ['S0921', 'M', 69, 70, 67, 'none'],
  ['S0922', 'F', 35, 53, 46, 'none'],
  ['S0923', 'M', 72, 66, 66, 'none'],
  ['S0924', 'F', 54, 65, 65, 'none'],
  ['S0925', 'M', 74, 70, 69, 'none'],
  ['S0926', 'M', 74, 64, 60, 'completed'],
  ['S0927', 'M', 64, 56, 52, 'none'],
  ['S0928', 'F', 65, 61, 71, 'completed'],
  ['S0929', 'M', 46, 43, 44, 'completed'],
  ['S0930', 'F', 48, 56, 51, 'none'],
  ['S0931', 'M', 67, 74, 70, 'completed'],
  ['S0932', 'M', 62, 57, 62, 'none'],
  ['S0933', 'M', 61, 71, 73, 'completed'],
  ['S0934', 'M', 70, 75, 74, 'completed'],
  ['S0935', 'M', 98, 87, 90, 'completed'],
  ['S0936', 'M', 70, 63, 58, 'none'],
  ['S0937', 'M', 67, 57, 53, 'none'],
  ['S0938', 'F', 57, 58, 57, 'none'],
  ['S0939', 'M', 85, 81, 85, 'completed'],
  ['S0940', 'M', 77, 68, 69, 'completed'],
  ['S0941', 'M', 72, 66, 72, 'completed'],
  ['S0942', 'F', 78, 91, 96, 'none'],
  ['S0943', 'M', 81, 66, 64, 'none'],
  ['S0944', 'M', 61, 62, 61, 'completed'],
  ['S0945', 'F', 58, 68, 61, 'none'],
  ['S0946', 'F', 54, 61, 58, 'none'],
  ['S0947', 'M', 82, 82, 80, 'none'],
  ['S0948', 'F', 49, 58, 60, 'none'],
  ['S0949', 'M', 49, 50, 52, 'completed'],
  ['S0950', 'F', 57, 75, 73, 'completed'],
  ['S0951', 'M', 94, 73, 71, 'none'],
  ['S0952', 'F', 75, 77, 83, 'completed'],
  ['S0953', 'F', 74, 74, 72, 'none'],
  ['S0954', 'M', 58, 52, 54, 'completed'],
  ['S0955', 'F', 62, 69, 69, 'none'],
  ['S0956', 'M', 72, 57, 62, 'none'],
  ['S0957', 'M', 84, 87, 81, 'none'],
  ['S0958', 'F', 92, 100, 100, 'none'],
  ['S0959', 'F', 45, 63, 59, 'none'],
  ['S0960', 'M', 75, 81, 71, 'none'],
  ['S0961', 'F', 56, 58, 64, 'none'],
  ['S0962', 'F', 48, 54, 53, 'none'],
  ['S0963', 'F', 100, 100, 100, 'none'],
  ['S0964', 'F', 65, 76, 75, 'completed'],
  ['S0965', 'M', 72, 57, 58, 'none'],
  ['S0966', 'F', 62, 70, 72, 'none'],
  ['S0967', 'M', 66, 68, 64, 'completed'],
  ['S0968', 'M', 63, 63, 60, 'none'],
  ['S0969', 'F', 68, 76, 67, 'none'],
  ['S0970', 'F', 75, 84, 80, 'none'],
  ['S0971', 'F', 89, 100, 100, 'none'],
  ['S0972', 'M', 78, 72, 69, 'completed'],
  ['S0973', 'F', 53, 50, 60, 'completed'],
  ['S0974', 'F', 49, 65, 61, 'none'],
  ['S0975', 'F', 54, 63, 67, 'none'],
  ['S0976', 'F', 64, 82, 77, 'completed'],
  ['S0977', 'M', 60, 62, 60, 'completed'],
  ['S0978', 'M', 62, 65, 58, 'none'],
  ['S0979', 'M', 55, 41, 48, 'completed'],
  ['S0980', 'F', 91, 95, 94, 'none'],
  ['S0981', 'F', 8, 24, 23, 'none'],
  ['S0982', 'M', 81, 78, 78, 'none'],
  ['S0983', 'M', 79, 85, 86, 'completed'],
  ['S0984', 'F', 78, 87, 91, 'completed'],
  ['S0985', 'F', 74, 75, 82, 'none'],
  ['S0986', 'M', 57, 51, 54, 'none'],
  ['S0987', 'F', 40, 59, 51, 'none'],
  ['S0988', 'M', 81, 75, 76, 'completed'],
  ['S0989', 'F', 44, 45, 45, 'none'],
  ['S0990', 'F', 67, 86, 83, 'completed'],
  ['S0991', 'M', 86, 81, 75, 'completed'],
  ['S0992', 'F', 65, 82, 78, 'completed'],
  ['S0993', 'F', 55, 76, 76, 'none'],
  ['S0994', 'F', 62, 72, 74, 'none'],
  ['S0995', 'M', 63, 63, 62, 'none'],
  ['S0996', 'F', 88, 99, 95, 'completed'],
  ['S0997', 'M', 62, 55, 55, 'none'],
  ['S0998', 'F', 59, 71, 65, 'completed'],
  ['S0999', 'F', 68, 78, 77, 'completed'],
  ['S1000', 'F', 77, 86, 86, 'none']
];
