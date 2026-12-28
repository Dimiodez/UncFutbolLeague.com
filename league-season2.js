/* Public collaborator snapshot. Provisional UFL Season 2 memberships, not VA registrations.
 * Source: https://ufl-simple-site.web.app/ · observed 2026-10-02.
 * The source's first 10v10 season belongs to UFL Season 2.
 */
// Reviewed VA registrations -> stable existing UFL pages. Never infer player identity
// from a renamed team. Old VA abbreviations continue to resolve through aliases.
const leagueOfficialClubLinks = {
  '6v6': {
    ARS:{teamId:26,key:'ARS'}, ITA:{teamId:25,key:'ITA'}, LA:{teamId:24,key:'LA'},
    FCB:{teamId:5,key:'club-1790623010463'},
    PUM:{teamId:7,key:'club-1790182560035'},
    DRU:{teamId:8,key:'club-1790181684396-429'},
    TK:{teamId:23,key:'club-1790181828884'},
    PHN:{teamId:18,key:'club-1790182556439'},
    ROM:{teamId:16,key:'ROM'}, TLC:{teamId:14,key:'TLC'}
  },
  '10v10': {
    NSH:{teamId:27,key:'NSH'},
    MAY:{teamId:19,key:'club-1790120967830'},
    RM:{teamId:22,key:'club-1790121392083'},
    PALA:{teamId:20,key:'PALA'},
    TK:{teamId:11,key:'club-1790121397312'},
    TFC:{teamId:17,key:'TFC'},
    ACM:{teamId:21,key:'club-1790121273837'},
    NOB:{teamId:15,key:'NOB'}
  }
};
const leagueProvisionalSeasons = {
  "6v6": {
    "clubs": [
      {
        "id": "club-1790623010463",
        "name": "UFL Bayern",
        "art": true,
        "key": "club-1790623010463",
        "logo": "/assets/league/club-1790623010463-crest.png",
        "image": "/assets/league/club-1790623010463.jpg"
      },
      {
        "id": "club-1790181684396-429",
        "name": "UFL Druzhba",
        "art": true,
        "key": "club-1790181684396-429",
        "logo": "/assets/league/club-1790181684396-429-crest.png",
        "image": "/assets/league/club-1790181684396-429.jpg"
      },
      {
        "id": "LA",
        "name": "UFL LA FC",
        "art": true,
        "key": "LA",
        "logo": "/assets/league/club-1790814116306-crest.png",
        "image": "/assets/league/club-1790814116306.jpg"
      },
      {
        "id": "ITA",
        "name": "UFL Tenerife",
        "art": true,
        "key": "ITA",
        "logo": "/assets/league/club-1790181832909-crest.png",
        "image": "/assets/league/club-1790181832909.jpg"
      },
      {
        "id": "club-1790182560035",
        "name": "UFL Pumas",
        "art": true,
        "key": "club-1790182560035",
        "logo": "/assets/league/club-1790182560035-crest.png",
        "image": "/assets/league/club-1790182560035.jpg"
      },
      {
        "id": "club-1790182556439",
        "name": "UFL Ripp and the Rippettes",
        "art": false,
        "key": "club-1790182556439",
        "logo": "/assets/ufl-mark.webp",
        "image": "/assets/ufl-banner.jpg"
      },
      {
        "id": "club-1790181744567",
        "name": "UFL Roma",
        "art": true,
        "key": "ROM",
        "logo": "/assets/league/club-1790181744567-crest.png",
        "image": "/assets/league/club-1790181744567.jpg"
      },
      {
        "id": "club-1790181828884",
        "name": "UFL Tabasco Kids",
        "art": true,
        "key": "club-1790181828884",
        "logo": "/assets/league/club-1790181828884-crest.png",
        "image": "/assets/league/club-1790181828884.jpg"
      },
      {
        "id": "club-1790181751528",
        "name": "UFL Toluca",
        "art": true,
        "key": "TLC",
        "logo": "/assets/league/club-1790181751528-crest.png",
        "image": "/assets/league/club-1790181751528.jpg"
      }
    ],
    "players": [
      {
        "id": "1790190796702",
        "name": "afoe000",
        "club": "ITA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190667177",
        "name": "BIGHIMUP",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190859371-163",
        "name": "bilal",
        "club": "club-1790182556439",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190705067-576",
        "name": "BN",
        "club": "club-1790181828884",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790183047280",
        "name": "Bravo",
        "club": "club-1790182560035",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790181685288-757",
        "name": "Bruceybistro",
        "club": "club-1790181684396-429",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190586159-566",
        "name": "bRzGabriel98",
        "club": "ROM",
        "role": "captain",
        "displayName": "Gabe",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790642026871",
        "name": "Countryhype762",
        "club": "club-1790623010463",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190676598",
        "name": "DelCidd",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790183123676-110",
        "name": "DimiOdez",
        "club": "ROM",
        "role": "captain",
        "displayName": "DimiOdez",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790183044696",
        "name": "dirtbradley",
        "club": "club-1790182560035",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190660338",
        "name": "Dlowwtv",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790642010611",
        "name": "DMellow",
        "club": "club-1790623010463",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190806748",
        "name": "DTXtre-",
        "club": "ITA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190663693",
        "name": "elgucci_",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190704973-305",
        "name": "ESpahr09",
        "club": "club-1790181828884",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190859482-283",
        "name": "germanwigends",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190704881-937",
        "name": "glesh88",
        "club": "club-1790181828884",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190778704-703",
        "name": "Goose",
        "club": "ITA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790642340767-864",
        "name": "Grazman12",
        "club": "club-1790623010463",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190860064-579",
        "name": "Hockey Soon",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190860300-203",
        "name": "i_spit_hot_fire",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790181684944-833",
        "name": "J2theGut22",
        "club": "club-1790181684396-429",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190705173-714",
        "name": "Jabari8",
        "club": "club-1790181828884",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190644947",
        "name": "Kay!",
        "club": "ROM",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190802026",
        "name": "KovacsKitchen",
        "club": "ITA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790183017803",
        "name": "liz",
        "club": "club-1790182560035",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790183049971",
        "name": "LondonIsRed",
        "club": "club-1790182560035",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190859816-95",
        "name": "LOW T (Bradical)",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790181684544-51",
        "name": "Luuuiiisss7",
        "club": "club-1790181684396-429",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190705262-348",
        "name": "MateoEaves",
        "club": "club-1790181828884",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190642688",
        "name": "matt",
        "club": "ROM",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190810867",
        "name": "MiaSanMJ",
        "club": "ITA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790183039659",
        "name": "NB",
        "club": "club-1790182560035",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190674359",
        "name": "percadin",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190859933-666",
        "name": "phantom",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790183038104",
        "name": "RaengerQuan",
        "club": "club-1790182560035",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790814959657",
        "name": "Rich-1 (Gir)",
        "club": "LA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190859244-598",
        "name": "Ripp",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790181684846-757",
        "name": "Salmon",
        "club": "club-1790181684396-429",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790181684658-361",
        "name": "Schweinslap",
        "club": "club-1790181684396-429",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190671571",
        "name": "Sesmas",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190669844",
        "name": "Starnesy",
        "club": "TLC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790181684781-316",
        "name": "thealphabetman",
        "club": "club-1790181684396-429",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790190639670",
        "name": "TheFlav",
        "club": "ROM",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790814944202",
        "name": "tink7020",
        "club": "LA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190859698-251",
        "name": "Turd \"El Tito\" Ferguson",
        "club": "club-1790182556439",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190586283-677",
        "name": "Vinicimnj",
        "club": "ROM",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790642014844",
        "name": "WizardBelly",
        "club": "club-1790623010463",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790190704776-702",
        "name": "xaleshx",
        "club": "club-1790181828884",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790182936683-637",
        "name": "zo",
        "club": "club-1790182560035",
        "number": "",
        "portrait": true
      }
    ]
  },
  "10v10": {
    "clubs": [
      {
        "id": "club-1790120967830",
        "name": "UFL Maykop",
        "art": true,
        "webpCrest": false,
        "key": "club-1790120967830",
        "logo": "/assets/league/club-1790120967830-crest.png",
        "image": "/assets/league/club-1790120967830.jpg"
      },
      {
        "id": "club-1790121273837",
        "name": "UFL Milan",
        "art": true,
        "webpCrest": false,
        "key": "club-1790121273837",
        "logo": "/assets/league/club-1790121273837-crest.png",
        "image": "/assets/league/club-1790121273837.jpg"
      },
      {
        "id": "club-1790619733785",
        "name": "UFL Newell's Old Boys",
        "art": true,
        "webpCrest": true,
        "key": "NOB",
        "logo": "/assets/league/club-1790619733785-crest.webp",
        "image": "/assets/league/club-1790619733785.jpg"
      },
      {
        "id": "club-1790121387566",
        "name": "UFL Palace",
        "art": true,
        "webpCrest": false,
        "key": "PALA",
        "logo": "/assets/league/club-1790121387566-crest.png",
        "image": "/assets/league/club-1790121387566.jpg"
      },
      {
        "id": "club-1790121392083",
        "name": "UFL Real Madrid",
        "art": true,
        "webpCrest": false,
        "key": "club-1790121392083",
        "logo": "/assets/league/club-1790121392083-crest.png",
        "image": "/assets/league/club-1790121392083.jpg"
      },
      {
        "id": "club-1790121397312",
        "name": "UFL Tabasco Kids",
        "art": true,
        "webpCrest": false,
        "key": "club-1790121397312",
        "logo": "/assets/league/club-1790121397312-crest.png",
        "image": "/assets/league/club-1790121397312.jpg"
      },
      {
        "id": "club-1790121400457",
        "name": "UFL Timbers FC",
        "art": true,
        "webpCrest": false,
        "key": "TFC",
        "logo": "/assets/league/club-1790121400457-crest.png",
        "image": "/assets/league/club-1790121400457.jpg"
      }
    ],
    "players": [
      {
        "id": "1790122703146",
        "name": "A_Poon",
        "club": "club-1790121392083",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123549571",
        "name": "Akindele",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122712488",
        "name": "apollo",
        "club": "club-1790121392083",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121430865",
        "name": "BIGHIMUP",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122562723",
        "name": "bilal",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123489190",
        "name": "BN",
        "club": "club-1790121397312",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121424937",
        "name": "Bravo",
        "club": "club-1790121273837",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790120497356-13",
        "name": "Bruceybistro",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122696180",
        "name": "Cam",
        "club": "club-1790121392083",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790619965030",
        "name": "Cookie",
        "club": "NOB",
        "number": "",
        "portrait": "/assets/league/player-1790619965030.jpg"
      },
      {
        "id": "1790123570856",
        "name": "Darco",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123565614",
        "name": "DelCidd",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790179840025",
        "name": "DimiOdez",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121465585",
        "name": "dirtbradley",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123522030",
        "name": "DirtyMike937",
        "club": "club-1790121397312",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790121436406",
        "name": "Dlowwtv",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122659659",
        "name": "DonkeyKongsBong",
        "club": "club-1790121392083",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122621591",
        "name": "Dr. Drei",
        "club": "PALA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123586781",
        "name": "elgucci_",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123471439",
        "name": "ESpahr09",
        "club": "club-1790121397312",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122664677",
        "name": "GABE",
        "club": "club-1790121392083",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122588664",
        "name": "germanwigends",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123457233",
        "name": "glesh88",
        "club": "club-1790121397312",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121469933",
        "name": "Goose",
        "club": "club-1790121273837",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790179864164",
        "name": "Grazman12",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122602942",
        "name": "Hockey Soon",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790179851406",
        "name": "hoobear",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122635033",
        "name": "i_spit_hot_fire",
        "club": "PALA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790120497236-845",
        "name": "J2theGut22",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123484480",
        "name": "Jabari8",
        "club": "club-1790121397312",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122592945",
        "name": "Jamal",
        "club": "PALA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122644795",
        "name": "KLee",
        "club": "club-1790121392083",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123579369",
        "name": "Kool Kat#007",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790644756893",
        "name": "lebon",
        "club": "NOB",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121452730",
        "name": "Lil Bean",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122626361",
        "name": "liz",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790641841547-695",
        "name": "LondonIsRed",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122580955",
        "name": "LOW T (Bradical)",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790120496563-364",
        "name": "Luuuiiisss7",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123513674",
        "name": "MateoEaves",
        "club": "club-1790121397312",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123559357",
        "name": "matt",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790121456328",
        "name": "NB",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790121476332",
        "name": "Paydro",
        "club": "club-1790121273837",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123555318",
        "name": "percadin",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122597540",
        "name": "phantom",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123503783",
        "name": "pubixcube69",
        "club": "club-1790121397312",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121445567",
        "name": "RaengerQuan",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122570549",
        "name": "Ripp",
        "club": "PALA",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121491288",
        "name": "Robieshapiro",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122721364",
        "name": "ROSA",
        "club": "club-1790121392083",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790120496984-243",
        "name": "Salmon",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123545987",
        "name": "Sam Losco",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790120496887-778",
        "name": "Schweinslap",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123539930",
        "name": "Sesmas",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790622551235",
        "name": "soups",
        "club": "NOB",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123590975",
        "name": "Squirt",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123534921",
        "name": "Starnesy",
        "club": "TFC",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790120497079-130",
        "name": "thealphabetman",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790122680473",
        "name": "TheFlav",
        "club": "club-1790121392083",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790123529156",
        "name": "thughes",
        "club": "club-1790121397312",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122614866",
        "name": "Turd \"El Tito\" Ferguson",
        "club": "PALA",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790122674539",
        "name": "Vinicimnj",
        "club": "club-1790121392083",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790123449585",
        "name": "xaleshx",
        "club": "club-1790121397312",
        "number": "",
        "portrait": true
      },
      {
        "id": "1790121481875",
        "name": "Yang.16",
        "club": "club-1790121273837",
        "number": "",
        "portrait": false
      },
      {
        "id": "1790179826433",
        "name": "zo",
        "club": "club-1790120967830",
        "number": "",
        "portrait": true
      }
    ]
  }
};


function leagueRosterClubAliases(division, official, provisional = leagueProvisionalSeasons[division]) {
  // Provider abbreviations can change. Preserve collaborator profile/roster keys
  // when an official entry has the same key or a unique normalized club name.
  const clubIdentity=name=>String(name||'').replace(/^UFL\s+/i,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  return Object.fromEntries(Object.entries(official?.teams||{}).map(([key,team])=>{
    const detail=official?.teamDetails?.find(row=>row.key===key);
    const links=provisional?leagueOfficialClubLinks[division]||{}:{};
    const reviewed=detail?.teamId?Object.values(links).find(link=>link.teamId===detail.teamId):links[key];
    const exact=provisional?.clubs.find(c=>c.key===key);
    const matches=provisional?.clubs.filter(c=>clubIdentity(c.name)===clubIdentity(team[0]))||[];
    return [key,reviewed?.key||exact?.key||(matches.length===1?matches[0].key:key)];
  }));
}
