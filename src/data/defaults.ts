import type {
  AppWorkspaceData,
  EducationLevel,
  Fase,
  KokurikulerDimension,
  SchoolIdentity,
  SchoolTypeKey,
  Student,
  Subject,
  TeacherProfile,
} from '../types/raport';

export const GRADE_OPTIONS_BY_LEVEL: Record<
  EducationLevel,
  Array<{ grade: number; fase: Fase; label: string }>
> = {
  SD: [
    { grade: 1, fase: 'A', label: 'Kelas 1 (Fase A)' },
    { grade: 2, fase: 'A', label: 'Kelas 2 (Fase A)' },
    { grade: 3, fase: 'B', label: 'Kelas 3 (Fase B)' },
    { grade: 4, fase: 'B', label: 'Kelas 4 (Fase B)' },
    { grade: 5, fase: 'C', label: 'Kelas 5 (Fase C)' },
    { grade: 6, fase: 'C', label: 'Kelas 6 (Fase C)' },
  ],
  SMP: [
    { grade: 7, fase: 'D', label: 'Kelas 7 / VII (Fase D)' },
    { grade: 8, fase: 'D', label: 'Kelas 8 / VIII (Fase D)' },
    { grade: 9, fase: 'D', label: 'Kelas 9 / IX (Fase D)' },
  ],
  SMA: [
    { grade: 10, fase: 'E', label: 'Kelas 10 / X (Fase E)' },
    { grade: 11, fase: 'F', label: 'Kelas 11 / XI (Fase F)' },
    { grade: 12, fase: 'F', label: 'Kelas 12 / XII (Fase F)' },
  ],
  SMK: [
    { grade: 10, fase: 'E', label: 'Kelas 10 / X SMK (Fase E)' },
    { grade: 11, fase: 'F', label: 'Kelas 11 / XI SMK (Fase F)' },
    { grade: 12, fase: 'F', label: 'Kelas 12 / XII SMK (Fase F)' },
  ],
};

export const SCHOOL_TYPE_OPTIONS: Array<{
  key: SchoolTypeKey;
  level: EducationLevel;
  label: string;
  title: string;
  abbr: string;
}> = [
  { key: 'sd', level: 'SD', label: 'Sekolah Dasar (SD)', title: 'SEKOLAH DASAR', abbr: '(SD)' },
  { key: 'mi', level: 'SD', label: 'Madrasah Ibtidaiyah (MI)', title: 'MADRASAH IBTIDAIYAH', abbr: '(MI)' },
  { key: 'smp', level: 'SMP', label: 'Sekolah Menengah Pertama (SMP)', title: 'SEKOLAH MENENGAH PERTAMA', abbr: '(SMP)' },
  { key: 'mts', level: 'SMP', label: 'Madrasah Tsanawiyah (MTs)', title: 'MADRASAH TSANAWIYAH', abbr: '(MTs)' },
  { key: 'sma', level: 'SMA', label: 'Sekolah Menengah Atas (SMA)', title: 'SEKOLAH MENENGAH ATAS', abbr: '(SMA)' },
  { key: 'ma', level: 'SMA', label: 'Madrasah Aliyah (MA)', title: 'MADRASAH ALIYAH', abbr: '(MA)' },
  { key: 'smk', level: 'SMK', label: 'Sekolah Menengah Kejuruan (SMK)', title: 'SEKOLAH MENENGAH KEJURUAN', abbr: '(SMK)' },
];

export const MINISTRY_HEADER_OPTIONS = [
  {
    key: 'kemendikdasmen' as const,
    label: 'Kemendikdasmen RI',
    line1: 'KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH',
    line2: 'REPUBLIK INDONESIA',
  },
  {
    key: 'kemendikbudristek' as const,
    label: 'Kemendikbudristek RI',
    line1: 'KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI',
    line2: 'REPUBLIK INDONESIA',
  },
  {
    key: 'kemendikbud' as const,
    label: 'Kemendikbud RI',
    line1: 'KEMENTERIAN PENDIDIKAN DAN KEBUDAYAAN',
    line2: 'REPUBLIK INDONESIA',
  },
  {
    key: 'kemenag' as const,
    label: 'Kementerian Agama RI',
    line1: 'KEMENTERIAN AGAMA',
    line2: 'REPUBLIK INDONESIA',
  },
];

export const DEFAULT_KOKURIKULER_DIMENSIONS: KokurikulerDimension[] = [
  {
    id: 'dim_iman',
    kode: 'D1',
    name: 'Keimanan dan Ketakwaan terhadap Tuhan YME',
    description: 'Berakhlak mulia dalam hubungan dengan Tuhan, sesama manusia, dan alam.',
    indikator: [
      'Menjalankan ibadah dan doa sesuai keyakinan dengan tertib.',
      'Menunjukkan sikap jujur, santun, dan menghargai sesama.',
      'Menjaga kelestarian lingkungan sebagai wujud syukur.',
    ],
    isActive: true,
    urutan: 1,
  },
  {
    id: 'dim_kewargaan',
    kode: 'D2',
    name: 'Kewargaan & Kebinekaan Global',
    description: 'Menghargai keberagaman budaya, toleransi, dan cinta tanah air.',
    indikator: [
      'Menghormati perbedaan suku, agama, budaya, dan pendapat.',
      'Berpartisipasi aktif dalam kegiatan kebangsaan dan pelestarian budaya.',
      'Menunjukkan kepedulian terhadap isu sosial di lingkungan sekitar.',
    ],
    isActive: true,
    urutan: 2,
  },
  {
    id: 'dim_kritis',
    kode: 'D3',
    name: 'Penalaran Kritis',
    description: 'Mampu memproses informasi, menganalisis, dan mengambil keputusan logis.',
    indikator: [
      'Mengajukan pertanyaan relevan untuk menggali informasi.',
      'Menganalisis data atau fakta sebelum menarik kesimpulan.',
      'Mengevaluasi solusi alternatif secara objektif.',
    ],
    isActive: true,
    urutan: 3,
  },
  {
    id: 'dim_kreatif',
    kode: 'D4',
    name: 'Kreativitas',
    description: 'Menghasilkan gagasan dan karya orisinal yang bermakna.',
    indikator: [
      'Mengemukakan ide baru yang orisinal dalam penyelesaian proyek.',
      'Mengembangkan karya atau produk dengan pendekatan inovatif.',
      'Berani mencoba cara baru dan memperbaiki hasil karya.',
    ],
    isActive: true,
    urutan: 4,
  },
  {
    id: 'dim_kolaborasi',
    kode: 'D5',
    name: 'Kolaborasi & Gotong Royong',
    description: 'Bekerja sama secara aktif, peduli, dan berbagi dalam kelompok.',
    indikator: [
      'Berperan aktif dan berbagi tugas secara adil dalam kelompok.',
      'Menghargai kontribusi anggota tim dan membantu teman yang kesulitan.',
      'Menyelesaikan konflik kelompok secara musyawarah.',
    ],
    isActive: true,
    urutan: 5,
  },
  {
    id: 'dim_mandiri',
    kode: 'D6',
    name: 'Kemandirian',
    description: 'Bertanggung jawab atas proses dan hasil belajarnya sendiri.',
    indikator: [
      'Mengatur waktu dan menyelesaikan tugas tepat waktu tanpa bergantung.',
      'Menunjukkan inisiatif dalam mencari sumber belajar.',
      'Melakukan refleksi diri atas kelebihan dan hal yang perlu diperbaiki.',
    ],
    isActive: true,
    urutan: 6,
  },
  {
    id: 'dim_kesehatan',
    kode: 'D7',
    name: 'Kesehatan Jasmani & Mental',
    description: 'Menjaga kebugaran fisik, kebersihan, dan keseimbangan emosi.',
    indikator: [
      'Menerapkan pola hidup bersih, sehat, dan aktif bergerak.',
      'Mengelola emosi dengan baik saat menghadapi tantangan.',
      'Menjaga keselamatan diri dan lingkungan selama berkegiatan.',
    ],
    isActive: true,
    urutan: 7,
  },
  {
    id: 'dim_komunikasi',
    kode: 'D8',
    name: 'Komunikasi',
    description: 'Menyampaikan gagasan secara santun, jelas, dan efektif.',
    indikator: [
      'Menyampaikan pendapat secara runtut, jelas, dan santun.',
      'Menyimak pembicaraan orang lain dengan penuh perhatian.',
      'Menggunakan media lisan, tulis, atau visual secara efektif.',
    ],
    isActive: true,
    urutan: 8,
  },
];

export function getDefaultSubjectsForLevel(level: EducationLevel): Subject[] {
  const common: Subject[] = [
    {
      id: 'pai',
      code: 'PAI',
      name: 'Pendidikan Agama & Budi Pekerti',
      kkm: 75,
      tps: [
        { id: 'pai_tp1', code: 'TP 1', description: 'Memahami pesan pokok ajaran agama dan menerapkannya dalam perilaku sehari-hari.' },
        { id: 'pai_tp2', code: 'TP 2', description: 'Menunjukkan akhlak terpuji saling menghargai dan peduli terhadap sesama.' },
        { id: 'pai_tp3', code: 'TP 3', description: 'Mempraktikkan tata cara ibadah wajib dan sunnah secara tertib.' },
      ],
    },
    {
      id: 'ppkn',
      code: 'PP',
      name: 'Pendidikan Pancasila',
      kkm: 75,
      tps: [
        { id: 'ppkn_tp1', code: 'TP 1', description: 'Mengidentifikasi nilai-nilai Pancasila dalam kehidupan sehari-hari di sekolah dan masyarakat.' },
        { id: 'ppkn_tp2', code: 'TP 2', description: 'Menunjukkan sikap patuh terhadap norma dan aturan yang berlaku.' },
        { id: 'ppkn_tp3', code: 'TP 3', description: 'Menghargai keragaman budaya dan bekerja sama dalam kegiatan gotong royong.' },
      ],
    },
    {
      id: 'bind',
      code: 'BIND',
      name: 'Bahasa Indonesia',
      kkm: 75,
      tps: [
        { id: 'bind_tp1', code: 'TP 1', description: 'Mengidentifikasi ide pokok dan informasi penting dari teks narasi serta informatif.' },
        { id: 'bind_tp2', code: 'TP 2', description: 'Menulis teks deskripsi dan laporan sederhana dengan kaidah EYD yang tepat.' },
        { id: 'bind_tp3', code: 'TP 3', description: 'Menyampaikan pendapat dan hasil pengamatan secara lisan dengan bahasa santun.' },
      ],
    },
    {
      id: 'mtk',
      code: 'MTK',
      name: 'Matematika',
      kkm: 72,
      tps: [
        { id: 'mtk_tp1', code: 'TP 1', description: 'Melakukan operasi hitung bilangan dan pemecahan masalah kontekstual.' },
        { id: 'mtk_tp2', code: 'TP 2', description: 'Menganalisis konsep geometri, pengukuran, dan hubungan antarbesaran.' },
        { id: 'mtk_tp3', code: 'TP 3', description: 'Menyajikan dan menafsirkan data menggunakan tabel dan diagram.' },
      ],
    },
  ];

  if (level === 'SD') {
    return [
      ...common,
      {
        id: 'ipas',
        code: 'IPAS',
        name: 'Ilmu Pengetahuan Alam & Sosial',
        kkm: 75,
        tps: [
          { id: 'ipas_tp1', code: 'TP 1', description: 'Menjelaskan keterkaitan sistem organ tubuh manusia dan cara menjaga kesehatannya.' },
          { id: 'ipas_tp2', code: 'TP 2', description: 'Menganalisis hubungan antarmakhluk hidup dalam ekosistem serta keseimbangan alam.' },
          { id: 'ipas_tp3', code: 'TP 3', description: 'Mengidentifikasi kondisi geografis Indonesia dan aktivitas ekonomi masyarakat.' },
        ],
      },
      {
        id: 'bing',
        code: 'BING',
        name: 'Bahasa Inggris',
        kkm: 75,
        tps: [
          { id: 'bing_tp1', code: 'TP 1', description: 'Memahami kosakata dan ungkapan sederhana dalam percakapan sehari-hari.' },
          { id: 'bing_tp2', code: 'TP 2', description: 'Membaca dan menulis kalimat pendek berbahasa Inggris dengan tepat.' },
        ],
      },
      {
        id: 'pjok',
        code: 'PJOK',
        name: 'Pendidikan Jasmani, Olahraga & Kesehatan',
        kkm: 75,
        tps: [
          { id: 'pjok_tp1', code: 'TP 1', description: 'Mempraktikkan variasi gerak dasar lokomotor, non-lokomotor, dan manipulatif.' },
          { id: 'pjok_tp2', code: 'TP 2', description: 'Menerapkan pola hidup bersih, sehat, dan sportivitas dalam permainan.' },
        ],
      },
      {
        id: 'sbdp',
        code: 'SENI',
        name: 'Seni Budaya & Prakarya',
        kkm: 75,
        tps: [
          { id: 'sbdp_tp1', code: 'TP 1', description: 'Mengekspresikan karya seni rupa dengan komposisi warna yang harmonis.' },
          { id: 'sbdp_tp2', code: 'TP 2', description: 'Menyanyikan lagu daerah dan nasional sesuai tempo serta tinggi rendah nada.' },
        ],
      },
    ];
  }

  if (level === 'SMP') {
    return [
      ...common,
      {
        id: 'ipa',
        code: 'IPA',
        name: 'Ilmu Pengetahuan Alam',
        kkm: 75,
        tps: [
          { id: 'ipa_tp1', code: 'TP 1', description: 'Menerapkan metode ilmiah dalam penyelidikan besaran, zat, dan perubahannya.' },
          { id: 'ipa_tp2', code: 'TP 2', description: 'Menganalisis sistem organisasi kehidupan dan interaksi makhluk hidup.' },
        ],
      },
      {
        id: 'ips',
        code: 'IPS',
        name: 'Ilmu Pengetahuan Sosial',
        kkm: 75,
        tps: [
          { id: 'ips_tp1', code: 'TP 1', description: 'Menganalisis kondisi geografis, interaksi sosial, dan dinamika kependudukan.' },
          { id: 'ips_tp2', code: 'TP 2', description: 'Memahami kegiatan ekonomi masyarakat dan peran lembaga sosial.' },
        ],
      },
      {
        id: 'bing',
        code: 'BING',
        name: 'Bahasa Inggris',
        kkm: 75,
        tps: [
          { id: 'bing_tp1', code: 'TP 1', description: 'Memahami teks deskriptif, naratif, dan prosedur sederhana berbahasa Inggris.' },
          { id: 'bing_tp2', code: 'TP 2', description: 'Menyusun teks lisan dan tulis sederhana sesuai konteks sosial.' },
        ],
      },
      {
        id: 'inf',
        code: 'INF',
        name: 'Informatika',
        kkm: 75,
        tps: [
          { id: 'inf_tp1', code: 'TP 1', description: 'Menerapkan berpikir komputasional untuk menyelesaikan persoalan logika.' },
          { id: 'inf_tp2', code: 'TP 2', description: 'Menggunakan perangkat lunak pengolah kata, angka, dan literasi digital secara aman.' },
        ],
      },
      {
        id: 'pjok',
        code: 'PJOK',
        name: 'Pendidikan Jasmani, Olahraga & Kesehatan',
        kkm: 75,
        tps: [
          { id: 'pjok_tp1', code: 'TP 1', description: 'Mempraktikkan keterampilan gerak spesifik permainan bola besar dan kebugaran jasmani.' },
        ],
      },
      {
        id: 'seni',
        code: 'SENI',
        name: 'Seni Budaya & Prakarya',
        kkm: 75,
        tps: [
          { id: 'seni_tp1', code: 'TP 1', description: 'Berkarya seni rupa, musik, atau prakarya berbasis kearifan lokal.' },
        ],
      },
    ];
  }

  // SMA / SMK
  const seniorSubjects: Subject[] = [
    ...common,
    {
      id: 'bing',
      code: 'BING',
      name: 'Bahasa Inggris',
      kkm: 75,
      tps: [
        { id: 'bing_tp1', code: 'TP 1', description: 'Menganalisis fungsi sosial, struktur teks, dan unsur kebahasaan teks eksposisi dan naratif.' },
        { id: 'bing_tp2', code: 'TP 2', description: 'Memproduksi teks lisan dan tulis berbahasa Inggris secara kritis dan komunikatif.' },
      ],
    },
    {
      id: 'sej',
      code: 'SEJ',
      name: 'Sejarah',
      kkm: 75,
      tps: [
        { id: 'sej_tp1', code: 'TP 1', description: 'Menganalisis peristiwa sejarah nasional dan keterkaitannya dengan kehidupan masa kini.' },
      ],
    },
    {
      id: 'inf',
      code: 'INF',
      name: 'Informatika',
      kkm: 75,
      tps: [
        { id: 'inf_tp1', code: 'TP 1', description: 'Merancang algoritma pemrograman dan analisis data secara terstruktur.' },
      ],
    },
    {
      id: 'pjok',
      code: 'PJOK',
      name: 'Pendidikan Jasmani, Olahraga & Kesehatan',
      kkm: 75,
      tps: [
        { id: 'pjok_tp1', code: 'TP 1', description: 'Mengevaluasi keterampilan gerak dan program latihan kebugaran jasmani.' },
      ],
    },
  ];

  if (level === 'SMK') {
    seniorSubjects.push({
      id: 'kejuruan',
      code: 'KK',
      name: 'Konsentrasi Keahlian / Produktif',
      kkm: 78,
      tps: [
        { id: 'kk_tp1', code: 'TP 1', description: 'Menerapkan prosedur keselamatan kerja (K3LH) dan standar operasional industri.' },
        { id: 'kk_tp2', code: 'TP 2', description: 'Menyelesaikan proyek praktik kejuruan sesuai standar kompetensi kerja.' },
      ],
    });
  } else {
    seniorSubjects.push(
      {
        id: 'fis',
        code: 'IPA',
        name: 'Ilmu Pengetahuan Alam (Fisika/Kimia/Biologi)',
        kkm: 75,
        tps: [
          { id: 'fis_tp1', code: 'TP 1', description: 'Menganalisis fenomena alam melalui eksperimen dan pemodelan ilmiah.' },
        ],
      },
      {
        id: 'eko',
        code: 'IPS',
        name: 'Ilmu Pengetahuan Sosial (Ekonomi/Sosiologi/Geografi)',
        kkm: 75,
        tps: [
          { id: 'eko_tp1', code: 'TP 1', description: 'Mengevaluasi dinamika sosial, ekonomi, dan keruangan masyarakat modern.' },
        ],
      },
    );
  }

  return seniorSubjects;
}

export function createDemoStudents(subjects: Subject[]): Student[] {
  const names: Array<{ name: string; nick: string; gender: 'L' | 'P'; parent: string }> = [
    { name: 'Ahmad Fauzan Pratama', nick: 'Fauzan', gender: 'L', parent: 'Budi Santoso' },
    { name: 'Aisyah Putri Ramadhani', nick: 'Aisyah', gender: 'P', parent: 'Hendra Wijaya' },
    { name: 'Bagas Adi Nugroho', nick: 'Bagas', gender: 'L', parent: 'Slamet Riyadi' },
    { name: 'Citra Lestari Dewi', nick: 'Citra', gender: 'P', parent: 'Agus Salim' },
    { name: 'Dimas Arya Saputra', nick: 'Dimas', gender: 'L', parent: 'Eko Prasetyo' },
    { name: 'Fitriani Nur Azizah', nick: 'Fitri', gender: 'P', parent: 'Ahmad Hidayat' },
    { name: 'Gilang Ramadhan', nick: 'Gilang', gender: 'L', parent: 'Dedi Kurniawan' },
    { name: 'Hana Salsabila', nick: 'Hana', gender: 'P', parent: 'Rudi Hartono' },
  ];

  return names.map((item, idx) => {
    const base = 76 + ((idx * 7) % 18);
    const grades: Record<string, number> = {};
    const tpGrades: Record<string, Record<string, number>> = {};
    const utsGrades: Record<string, number> = {};
    const uasGrades: Record<string, number> = {};

    subjects.forEach((sub, sIdx) => {
      const subScore = Math.min(98, Math.max(68, base + ((sIdx * 3 - idx * 2) % 11)));
      const tpMap: Record<string, number> = {};
      sub.tps.forEach((tp, tIdx) => {
        tpMap[tp.id] = Math.min(99, Math.max(65, subScore + (tIdx % 2 === 0 ? 2 : -3)));
      });
      tpGrades[sub.id] = tpMap;
      utsGrades[sub.id] = Math.min(98, Math.max(66, subScore - 1));
      uasGrades[sub.id] = Math.min(99, Math.max(68, subScore + 1));
      grades[sub.id] = subScore;
    });

    return {
      id: `stu_demo_${idx + 1}`,
      nis: `202600${idx + 1}`,
      nisn: `014567890${idx + 1}`,
      name: item.name,
      nickname: item.nick,
      birthPlace: 'Jakarta',
      birthDate: `${10 + idx} Mei 2015`,
      gender: item.gender,
      religion: 'Islam',
      previousEducation: 'TK Harapan Bangsa',
      address: `Jl. Pendidikan No. ${12 + idx}, Jakarta`,
      parentName: item.parent,
      fatherName: item.parent,
      motherName: 'Siti Aminah',
      fatherJob: 'Wiraswasta',
      motherJob: 'Ibu Rumah Tangga',
      parentStreet: `Jl. Pendidikan No. ${12 + idx}`,
      parentVillage: 'Menteng',
      parentDistrict: 'Menteng',
      parentCity: 'Jakarta Pusat',
      parentProvince: 'DKI Jakarta',
      guardianName: '',
      guardianJob: '',
      guardianAddress: '',
      grades,
      tpGrades,
      utsGrades,
      uasGrades,
      attendance: {
        sakit: idx % 3 === 0 ? 1 : 0,
        izin: idx % 4 === 0 ? 1 : 0,
        alpha: 0,
      },
      extracurriculars: [
        {
          id: `ek_demo_${idx}`,
          name: 'Pramuka',
          predicate: idx % 2 === 0 ? 'Sangat Baik' : 'Baik',
          description: 'Aktif mengikuti kegiatan kepramukaan dan menunjukkan sikap disiplin.',
        },
      ],
      teacherNote:
        idx % 2 === 0
          ? 'Pertahankan semangat belajar, kedisiplinan, dan keaktifan di kelas.'
          : 'Terus tingkatkan ketelitian dalam mengerjakan tugas dan latihan mandiri.',
    };
  });
}

export function createInitialWorkspace(
  profile: TeacherProfile,
  options: { withDemoStudents?: boolean } = {},
): AppWorkspaceData {
  const subjects = getDefaultSubjectsForLevel(profile.level);
  const students = options.withDemoStudents ? createDemoStudents(subjects) : [];

  const school: SchoolIdentity = {
    schoolName: profile.schoolName || 'SD Negeri Nusantara 01',
    npsn: '20104582',
    address: 'Jl. Pendidikan Raya No. 14',
    village: 'Menteng',
    district: 'Menteng',
    city: 'Jakarta Pusat',
    province: 'DKI Jakarta',
    postalCode: '10310',
    phone: '(021) 31901234',
    email: 'info@sekolah.sch.id',
    website: 'https://sekolah.sch.id',
    academicYear: '2026/2027',
    semester: 'Ganjil',
    level: profile.level,
    schoolType: profile.schoolType,
    ministryHeader:
      profile.schoolType === 'mi' || profile.schoolType === 'mts' || profile.schoolType === 'ma'
        ? 'kemenag'
        : 'kemendikdasmen',
    grade: profile.grade,
    fase: profile.fase,
    className: profile.className || `${profile.grade}-A`,
    homeroomTeacher: profile.teacherName,
    homeroomNip: '-',
    principalName: 'Kepala Sekolah, M.Pd.',
    principalNip: '-',
    reportPlace: 'Jakarta',
    reportDate: '19 Desember 2026',
    showKokurikulerInRaport: true,
    raportFont: 'serif',
    raportFontSizePt: 11,
    paperSize: 'A4',
    themeId: 'kemendikbud',
    customThemeHex: '#3730A3',
    autoBackupEnabled: true,
    autoBackupIntervalSec: 60,
    heroBannerPreset: 'indigo',
  };

  return {
    school,
    subjects,
    students,
    kokurikuler: {
      dimensions: DEFAULT_KOKURIKULER_DIMENSIONS,
      activities: options.withDemoStudents
        ? [
            {
              id: 'keg_demo_1',
              namaKegiatan: 'Projek Gaya Hidup Berkelanjutan: Sekolah Hijau',
              tema: 'Gaya Hidup Berkelanjutan',
              deskripsi: 'Siswa merancang pengelolaan sampah organik dan penghijauan lingkungan kelas.',
              guruPenilai: profile.teacherName,
              semester: 'Ganjil',
              academicYear: '2026/2027',
              className: school.className,
              dimensiIds: ['dim_kolaborasi', 'dim_kreatif', 'dim_mandiri'],
            },
          ]
        : [],
      assessments: options.withDemoStudents
        ? students.flatMap((s, idx) => [
            {
              id: `as_demo_${s.id}_1`,
              studentId: s.id,
              kegiatanId: 'keg_demo_1',
              dimensiId: 'dim_kolaborasi',
              capaian: idx % 2 === 0 ? 'SB' : 'BSH',
              catatan: 'Aktif bekerja sama dalam kelompok piket dan proyek taman kelas.',
            },
            {
              id: `as_demo_${s.id}_2`,
              studentId: s.id,
              kegiatanId: 'keg_demo_1',
              dimensiId: 'dim_kreatif',
              capaian: 'BSH',
              catatan: 'Mampu membuat karya daur ulang sederhana dengan rapi.',
            },
          ])
        : [],
      descriptions: [],
    },
    updatedAt: new Date().toISOString(),
  };
}
