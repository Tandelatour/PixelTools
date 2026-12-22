/**
 * Pieces drawn or retouched by hand in PixelTools, taken into the provided
 * library so that they are the same everywhere. They are written with the
 * role letters (see CHARACTER_ROLE_COLORS); each frame lists its rows from
 * row `y`, without the transparent pixels at the end of a row.
 *
 * A drawn piece with the id of a generated one replaces it. `from` is the id
 * the piece had in the browser library where it was drawn, and `shift` how
 * many rows it was moved down since (mouths went down a row): the copy kept
 * in the browser is dropped when it is still the same drawing.
 */
export type DrawnFrame = { y: number; r: string[] };
export type DrawnPiece = {
  from: string;
  category: string;
  name: string;
  shift: number;
  frames: DrawnFrame[];
};

export const DRAWN_PIECES: DrawnPiece[] = [
  {
    from: "oreilles/gobelin",
    category: "Oreilles",
    name: "Gobelin",
    shift: 0,
    frames: [
      {
        y: 9,
        r: [
          ".aa..........................aa",
          ".ajaa......................aaja",
          "..ajuaaa................aaauja",
          "..akjuuuu..............uuuujka",
          "...akjuuu..............uuujka",
          "....aaaa................aaaa"
        ]
      }
    ]
  },
  {
    from: "oreilles/gobelin-copie",
    category: "Oreilles",
    name: "Gobelin 2",
    shift: 0,
    frames: [
      {
        y: 9,
        r: [
          "...aaaaa................aaaaa",
          "..ajjjjj................jjjjja",
          ".ajkkjjj................jjjkkja",
          "ajjkjjkku..............ukkjjkjja",
          ".aajjkkk................kkkjjaa",
          "...akjkk................kkjka",
          "....ajjj................jjja",
          ".....aaa................aaa"
        ]
      }
    ]
  },
  {
    from: "oreilles/gobelin-copie-copie",
    category: "Oreilles",
    name: "Gobelin 3",
    shift: 0,
    frames: [
      {
        y: 6,
        r: [
          "aaaa........................aaaa",
          "jjjjaa....................aajjjj",
          "ajjjjja..................ajjjjja",
          ".akhjjja................ajjjhka",
          "..akhhhj................jhhhka",
          "..ajkkhj................jhkkja",
          "...ajkkh................hkkja",
          "....akkh................hkka",
          ".....akk................kka",
          "....ajjk................kjja",
          "....ajjj................jjja",
          ".....aaa................aaa"
        ]
      }
    ]
  },
  // Goblin ears from the side, pointing back on the side of the head.
  {
    from: "oreilles/gobelin-cote",
    category: "Oreilles",
    name: "Gobelin (côté)",
    shift: 0,
    frames: [
      {
        y: 10,
        r: [
          "......aa",
          "......auaa",
          "......auuuaa",
          ".......ajuuua",
          ".......ajuuuu",
          ".......ajuuuu",
          "........aaauu",
          ".........ajuuuu"
        ]
      }
    ]
  },
  {
    from: "oreilles/gobelin-2-cote",
    category: "Oreilles",
    name: "Gobelin 2 (côté)",
    shift: 0,
    frames: [
      {
        y: 9,
        r: [
          "......aa",
          "......auaa",
          "......auuaa",
          "......ajuuua",
          ".......ajkuua",
          ".......ajkkuu",
          ".......ajukkk",
          "........ajukku",
          ".........ajuuuu"
        ]
      }
    ]
  },
  {
    from: "oreilles/gobelin-3-cote",
    category: "Oreilles",
    name: "Gobelin 3 (côté)",
    shift: 0,
    frames: [
      {
        y: 7,
        r: [
          "...aa",
          "...auaa",
          "....auuaa",
          "....ajuuuaa",
          ".....ajkuuua",
          ".....ajkkuuua",
          "......ajkkkuua",
          "......ajukkkuu",
          ".......ajukkku",
          "........ajukku",
          ".........ajuuuu"
        ]
      }
    ]
  },
  {
    from: "cheveux/courts",
    category: "Cheveux",
    name: "Courts",
    shift: 0,
    frames: [
      {
        y: 2,
        r: [
          "...........oooooooooo",
          ".........oohHHHHHHHHhoo",
          "........oHHHhHHHHHHhHHHo",
          ".......oHhHHHhHHHHhHHHhHo",
          ".......oHHhHHHhHHhHHHhHHo",
          ".......ohHhhHHhHHhHHhhHho",
          ".......oHhoooooooooooohHo",
          ".......oHo............oHo",
          ".......oho............oho",
          ".......a................a"
        ]
      }
    ]
  },
  {
    from: "cheveux/courts-cote",
    category: "Cheveux",
    name: "Courts (côté)",
    shift: 0,
    frames: [
      {
        y: 2,
        r: [
          "...........aaaaaaaaa",
          ".........aahHHHHHHHha",
          "........aHHHhhHHHHHHHa",
          ".......ahhHHHHHHhHHHHHa",
          ".......aHHHhHHHHHhHhHHa",
          ".......aHHHHhhhHHHHHhHa",
          "......ahHHHHHHHhaaaaaaa",
          "......aHhhHHHHhah",
          "......aHHhhHHhhh",
          "......ahHHhhhhh",
          "......ahhHHhaaH",
          "......ahhhha..H",
          "......ahhhha..H",
          ".......ahhha",
          ".......aahha",
          "........aahhaa",
          ".........aahhh",
          "..........aah",
          "...........a"
        ]
      }
    ]
  },
  {
    from: "cheveux/courts-dos",
    category: "Cheveux",
    name: "Courts (dos)",
    shift: 0,
    frames: [
      {
        y: 2,
        r: [
          "............aaaaaaaa",
          "..........aahHHHHHHhaa",
          ".........ahHhHHHHHHhHha",
          "........ahHHHHHHHHHHHHha",
          "........aHhHHHHHHHHHHhHa",
          "........aHHhHHHHHHHHhHHa",
          ".......ahHHhhHHHHHHhhHHha",
          ".......ahhHHHhHHHHhHHHhha",
          ".......ahhHHHHhHHhHHHHhha",
          ".......ahhhHHHhHHhHHHhhha",
          ".......aahhhHHHhhHHHhhhaa",
          ".........ahhHHHHHHHHhha",
          ".........ahhhhHHHHhhhha",
          ".........ahhHhHHHHhHhha",
          ".........ahhhhhHHhhhhha",
          ".........aahhhhhhhhhhaa",
          "..........aahhhhhhhhaa",
          "...........aahhhhhhaa",
          "............a..HH..a"
        ]
      }
    ]
  },
  {
    from: "cheveux/longs",
    category: "Cheveux",
    name: "Longs",
    shift: 0,
    frames: [
      {
        y: 2,
        r: [
          "...........oooooooooo",
          ".........ooHHHHHHHHHHoo",
          "........oHHHHHHHHHHHHHHo",
          ".......oHHHHHHHHHHHHHHHHo",
          "......oHHHHHHHHHHHHHHHHHHo",
          "......oHHHHHHHHHHHHHHHHHHo",
          "......oHHHHhoooooooohHHHHo",
          "......oHHHo..........oHHHo",
          ".....oHHHo............oHHHo",
          ".....oHHHa............aHHHo",
          "....oHHHoa............aoHHHo",
          "....oHHo................oHHo",
          "....oHHo................oHHo",
          "....oHHo................oHHo",
          "....oaHH................HHao",
          ".....oaHo..............oHao",
          "......aHho............ohHa",
          ".....aHHho............ohHHa",
          ".....aHHhho..........ohhHHa",
          ".....aHHh..............hHHa",
          ".....aaaa..............aaaa"
        ]
      }
    ]
  },
  {
    from: "cheveux/boucles",
    category: "Cheveux",
    name: "Bouclés",
    shift: 0,
    frames: [
      {
        y: 0,
        r: [
          "...........aaaaaaaaaa",
          ".........aahhhhhhhhhhaa",
          "........aahhhhhhhhhhhhaa",
          "......aahhhhhhhhhhhhhhhhaa",
          "......ahhhhhhhhhhhhhhhhhha",
          "......ahhhhhhhhhhhhhhhhhha",
          "......ahhhhhhhhhhhhhhhhhha",
          "......ahhhhhhhhhhhhhhhhhha",
          ".....ahhhaaaaaaaaaaaaaahhha",
          ".....ahhha............ahhha",
          ".....ahhaa............aahha",
          ".....aaha..............ahaa",
          ".....aaha..............ahaa",
          "......aa................aa"
        ]
      }
    ]
  },
  {
    from: "cheveux/longs-copie",
    category: "Cheveux",
    name: "Longs 2",
    shift: 0,
    frames: [
      {
        y: 1,
        r: [
          "..........hhhhhhhhhhhh",
          "........hhhHHhhHHHHHHhh",
          ".......hhHHHHHhhHHhhhhhh",
          ".....HhhHHHHHHHhhhhHHhhhh",
          "....hhhHHHHHHHHhhHHHHHhhhh",
          "...hhHHhhhhhhhhhHHHHHHHHhh",
          "...hHHhhHHHhhhhhHHHHHHHHHhh",
          "..hhHhHHHHhhoooooooohhhHHhh",
          "..hHHhHHHhh.........hHHhhHhh",
          "..hHhHHHHh............oHhhHh",
          "..hHhHHHhh............aHHhHh",
          "..hHhHHHha............aoHhhh",
          "..hhhHHHh...............HHh",
          "...HhHHHh...............hHh",
          "...hhhHHh...............hHh",
          "....hhHHhh.............hhHh",
          ".....hhHHh............hhhHh",
          "......hhHh...........hhHhHhh",
          ".......hHhH..........hHHhHHhh",
          ".......hhhH..........hhhhHHHh",
          "......hhh.............hhhHHHh",
          ".....hHHh..............hhHHhh",
          "....hhHhh..............hhHHh",
          "....hHHh................hHhh",
          "...hhHhh................hHHh",
          "...hHHh.................hHHh..h",
          "...hHh..................hhHh...h",
          "..hhHh...................hhHhhhh",
          "h.hhhh...................hhHHhh",
          "hhhh.....................hhhHh",
          ".hh.......................hhhh"
        ]
      }
    ]
  },
  {
    from: "barbe/bouc",
    category: "Barbe",
    name: "Bouc",
    shift: 1,
    frames: [
      {
        y: 19,
        r: ["...............HH", "...............hh", "...............hh"]
      }
    ]
  },
  {
    from: "barbe/courte",
    category: "Barbe",
    name: "Courte",
    shift: 1,
    frames: [
      {
        y: 15,
        r: [
          "........H..............H",
          "........HH...HHHHHH...HH",
          "........HHH..h....h..HHH",
          ".........oHHHHhHHhHHHHo",
          "..........oHHHHHHHHHHo",
          "..........ooHHHhhHHHoo",
          "...........oooooooooo"
        ]
      }
    ]
  },
  {
    from: "barbe/longue",
    category: "Barbe",
    name: "Longue",
    shift: 1,
    frames: [
      {
        y: 15,
        r: [
          "........H..............H",
          "........HH...HHHHHH...HH",
          "........hHH.HH....HH.HHh",
          "........hHHHHHhHHhHHHHHh",
          "........hhHHHHhHHhHHHHhh",
          ".........hHHHHHHHHHHHHh",
          ".........hhHHHHHHHHHHhh",
          "..........hHhHHHHHHhHh",
          "..........hHhHHHHHHhHh",
          "..........hhHHHHHHHHhh",
          "...........hHHHHHHHHh",
          "...........hHHHHHHHHh",
          "...........hHhHHHHhHh",
          "...........hHhHHHHhHh",
          "...........hHhHHHHhHh",
          "...........hhhHHHHhhh",
          ".............hhHHhh",
          "..............hHHh",
          "..............hHHh",
          "..............hHHh",
          "..............hHHh",
          "..............hhhh",
          "...............hh",
          "...............hh"
        ]
      }
    ]
  },
  {
    from: "barbe/longue-copie",
    category: "Barbe",
    name: "Longue 2",
    shift: 1,
    frames: [
      {
        y: 16,
        r: [
          ".............HHHHHH",
          ".............H....H",
          ".............HhHHhH",
          ".............HhHHhH",
          ".............hHHHHh",
          ".............hhhhhh"
        ]
      }
    ]
  },
  {
    from: "barbe/longue-copie-2",
    category: "Barbe",
    name: "Longue 3",
    shift: 1,
    frames: [
      {
        y: 13,
        r: [
          "........H..............H",
          ".......hH..............Hh",
          ".......hH..............Hh",
          ".......hH...HHHHHHHH...Hh",
          ".......hHHHHHH....HHHHHHh",
          ".......hHhHHHHhHHhHHHHhHh",
          "........hhhHHhhHHhhHHhhh",
          "........hHhHHHHHHHHHHhHh",
          "........hHHHHHHHHHHHHHHh",
          "........hHHHHhhhhhhHHHHh",
          "........hHhhHhHhhHhHhhHh",
          "........hHHhHHHhhHHHhHHh",
          "........hhhhHHHhhHHHhhhh",
          "...........hhhhhhhhhh"
        ]
      }
    ]
  },
  {
    from: "yeux/fatigues-copie",
    category: "Yeux",
    name: "Fatigués 2",
    shift: 0,
    frames: [
      {
        y: 12,
        r: ["..........aaaa....aaaa", "...........aa......aa"]
      }
    ]
  },
  {
    from: "yeux/fatigues-copie-copie",
    category: "Yeux",
    name: "Fatigués 3",
    shift: 0,
    frames: [
      {
        y: 11,
        r: [
          "...........ww......ww",
          "..........waaw....waaw",
          "..........waaw....waaw",
          "...........ww......ww"
        ]
      }
    ]
  },
  {
    from: "yeux/ronds-copie",
    category: "Yeux",
    name: "Ronds 2",
    shift: 0,
    frames: [
      {
        y: 12,
        r: ["...........waa....waa", "...........aaa....aaa"]
      },
      {
        y: 13,
        r: ["...........aa......aa"]
      }
    ]
  },
  {
    from: "bouche/petite-copie",
    category: "Bouche",
    name: "Petite 2",
    shift: 1,
    frames: [
      {
        y: 17,
        r: ["...............aa", "...............aa"]
      }
    ]
  },
  {
    from: "bouche/petite-copie-copie",
    category: "Bouche",
    name: "Petite 3",
    shift: 1,
    frames: [
      {
        y: 17,
        r: [".............aaaaaa", "..............aaaa"]
      }
    ]
  },
  {
    from: "bouche/petite-copie-copie-copie",
    category: "Bouche",
    name: "Petite 4",
    shift: 1,
    frames: [
      {
        y: 17,
        r: [".............aawwaa", "..............aaaa"]
      }
    ]
  },
  {
    from: "bouche/sourire-copie",
    category: "Bouche",
    name: "Sourire 2",
    shift: 1,
    frames: [
      {
        y: 17,
        r: [".............p....p", "..............pppp"]
      }
    ]
  },
  {
    from: "sous-vetements/brassiere-2-large",
    category: "Sous-vêtements",
    name: "Brassière 2 large",
    shift: 0,
    frames: [
      {
        y: 24,
        r: [
          "...........sss....sss",
          "..........sssss..sssss",
          "..........ssssszzsssss",
          "..........zsssz..zsssz",
          "...........zzz....zzz"
        ]
      }
    ]
  },
  {
    from: "sous-vetements/brassiere-3-large",
    category: "Sous-vêtements",
    name: "Brassière 3 large",
    shift: 0,
    frames: [
      {
        y: 23,
        r: [
          "...........zzzz..zzzz",
          "..........zsssszzssssz",
          ".........zssssssssssssz",
          ".........zssssssssssssz",
          ".........zssssssssssssz",
          "..........zsssszzssssz",
          "...........zzzz..zzzz"
        ]
      }
    ]
  }
];
