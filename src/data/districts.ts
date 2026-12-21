export interface RegionGroup {
  region: string;
  districts: string[];
}

export const UGANDA_REGIONS: RegionGroup[] = [
  {
    region: 'Cities',
    districts: [
      'Kampala Capital City',
      'Arua City',
      'Fort Portal City',
      'Gulu City',
      'Hoima City',
      'Jinja City',
      'Lira City',
      'Masaka City',
      'Mbale City',
      'Mbarara City',
      'Soroti City'
    ]
  },
  {
    region: 'Central Region',
    districts: [
      'Buikwe',
      'Bukomansimbi',
      'Butambala',
      'Buvuma',
      'Gomba',
      'Kalangala',
      'Kalungu',
      'Kassanda',
      'Kayunga',
      'Kiboga',
      'Kyankwanzi',
      'Kyotera',
      'Luweero',
      'Lwengo',
      'Lyantonde',
      'Masaka',
      'Mityana',
      'Mpigi',
      'Mubende',
      'Mukono',
      'Nakaseke',
      'Nakasongola',
      'Rakai',
      'Sembabule',
      'Wakiso'
    ]
  },
  {
    region: 'Eastern Region',
    districts: [
      'Amuria',
      'Budaka',
      'Bududa',
      'Bugiri',
      'Bugweri',
      'Bukedea',
      'Bukwo',
      'Bulambuli',
      'Busia',
      'Butaleja',
      'Butebo',
      'Buyende',
      'Iganga',
      'Kaberamaido',
      'Kalaki',
      'Kaliro',
      'Kamuli',
      'Kapchorwa',
      'Katakwi',
      'Kibuku',
      'Kumi',
      'Kween',
      'Luuka',
      'Manafwa',
      'Mayuge',
      'Namisindwa',
      'Namayingo',
      'Namutumba',
      'Ngora',
      'Pallisa',
      'Serere',
      'Sironko',
      'Soroti',
      'Tororo'
    ]
  },
  {
    region: 'Northern Region',
    districts: [
      'Abim',
      'Adjumani',
      'Agago',
      'Alebtong',
      'Amolatar',
      'Amudat',
      'Amuru',
      'Apac',
      'Dokolo',
      'Kaabong',
      'Karenga',
      'Kitgum',
      'Koboko',
      'Kole',
      'Kotido',
      'Kwania',
      'Lamwo',
      'Lira',
      'Madi-Okollo',
      'Maracha',
      'Moroto',
      'Moyo',
      'Nabilatuk',
      'Nakapiripirit',
      'Napak',
      'Nebbi',
      'Nwoya',
      'Obongi',
      'Omoro',
      'Otuke',
      'Oyam',
      'Pader',
      'Pakwach',
      'Terego',
      'Yumbe',
      'Zombo'
    ]
  },
  {
    region: 'Western Region',
    districts: [
      'Buhweju',
      'Buliisa',
      'Bundibugyo',
      'Bunyangabu',
      'Bushenyi',
      'Ibanda',
      'Isingiro',
      'Kabale',
      'Kabarole',
      'Kagadi',
      'Kakumiro',
      'Kamwenge',
      'Kanungu',
      'Kasese',
      'Kibaale',
      'Kikuube',
      'Kiruhura',
      'Kiryandongo',
      'Kisoro',
      'Kitagwenda',
      'Kyegegwa',
      'Kyenjojo',
      'Masindi',
      'Mbarara',
      'Mitooma',
      'Ntoroko',
      'Ntungamo',
      'Rubanda',
      'Rubirizi',
      'Rukiga',
      'Rukungiri',
      'Rwampara',
      'Sheema',
      'Kazo'
    ]
  }
];

// Flat list of all unique districts/cities (avoid flatMap for older Android/WebView compatibility)
export const ALL_DISTRICTS: string[] = Array.from(
  new Set(UGANDA_REGIONS.reduce<string[]>((acc, r) => acc.concat(r.districts), []))
).sort();

// Array with 'All Districts' at the front for dropdown selectors
export const UGANDA_DISTRICTS: string[] = ['All Districts', ...ALL_DISTRICTS];
