import type { TriviaQuestion } from '../types';

type CompactQ = [
  id: string,
  category:
    | 'MOVIES & TV'
    | 'GAMES & ARCADE'
    | 'TECH & GADGETS'
    | 'POP CULTURE'
    | 'TOYS & FADS'
    | 'SCIENCE & WORLD',
  prompt: string,
  options: [string, string, string, string],
  fact: string,
];

function buildPack(items: CompactQ[]): TriviaQuestion[] {
  return items.map(([id, category, prompt, options, fact]) => ({
    id,
    category,
    prompt,
    options,
    correctIndex: 0,
    fact,
    timeLimitSec: 15,
  }));
}

export const TV_GAMES_TECH_POP_PACK: TriviaQuestion[] = buildPack([
  // =========================================================================
  // MOVIES & TV — 80s Television (20 questions)
  // =========================================================================
  [
    'tv_cheers_bar',
    'MOVIES & TV',
    'Premiering in 1982, the beloved Boston sitcom "Cheers" was set in a neighborhood bar "where everybody knows..." what?',
    ['Your name', 'Your drink', 'Your story', 'Your team'],
    'Sam Malone, Diane, Carla, Norm, and Cliff ran for 11 seasons and won 28 Primetime Emmy Awards.',
  ],
  [
    'tv_golden_girls',
    'MOVIES & TV',
    'Debuting in 1985, "The Golden Girls" followed Dorothy, Rose, Blanche, and Sophia sharing a house in which sunny city?',
    ['Miami', 'San Diego', 'Tampa', 'Palm Springs'],
    'Their theme song "Thank You for Being a Friend" and late-night cheesecake chats became TV classics.',
  ],
  [
    'tv_miami_vice',
    'MOVIES & TV',
    'Which pastel-suit-and-synth-music 1984 cop drama starred Don Johnson and Philip Michael Thomas as detectives Crockett and Tubbs?',
    ['Miami Vice', 'Magnum, P.I.', 'Hill Street Blues', 'Hunter'],
    'Miami Vice changed 80s menswear overnight with T-shirts under blazers and sockless loafers.',
  ],
  [
    'tv_knight_rider',
    'MOVIES & TV',
    'On 1982\'s "Knight Rider", David Hasselhoff\'s Michael Knight fought crime alongside what talking, scanner-lit Pontiac Trans Am?',
    ['KITT', 'CARR', 'BOLT', 'TURBO'],
    'William Daniels provided the witty voice of KITT—the Knight Industries Two Thousand.',
  ],
  [
    'tv_a_team',
    'MOVIES & TV',
    'On 1983\'s "The A-Team", which gold-chain-wearing mechanic famously declared, "I pity the fool!" and hated flying?',
    ['B.A. Baracus (Mr. T)', 'Hannibal Smith', 'Face Peck', 'Howling Mad Murdock'],
    'Hannibal\'s "I love it when a plan comes together" and the black-and-red GMC van defined 80s action TV.',
  ],
  [
    'tv_macgyver',
    'MOVIES & TV',
    'Premiering in 1985, which resourceful secret agent preferred a Swiss Army knife and duct tape over firearms to escape traps?',
    ['MacGyver', 'Remington Steele', 'Thomas Magnum', 'Airwolf'],
    'Richard Dean Anderson\'s character was so famous that "to MacGyver" entered the Oxford English Dictionary.',
  ],
  [
    'tv_magnum_pi',
    'MOVIES & TV',
    'Sporting a thick mustache, Hawaiian shirts, and a red Ferrari 308, Tom Selleck starred as a private investigator in which 1980 show?',
    ['Magnum, P.I.', 'Simon & Simon', 'Miami Vice', 'T.J. Hooker'],
    'Magnum, P.I. ran for eight seasons on Oahu and made the Detroit Tigers cap an 80s icon.',
  ],
  [
    'tv_dallas_jr',
    'MOVIES & TV',
    'In November 1980, over 83 million US viewers tuned into the prime-time soap "Dallas" to finally learn the answer to what cliffhanger?',
    ['"Who shot J.R.?"', '"Who stole the oil?"', '"Where is Bobby?"', '"Who framed Sue Ellen?"'],
    'It was Kristin Shepard who pulled the trigger, making the episode one of the most-watched broadcasts in TV history.',
  ],
  [
    'tv_family_ties',
    'MOVIES & TV',
    'On 1982\'s "Family Ties", Michael J. Fox broke out playing Alex P. Keaton—a conservative teen raised by what kind of parents?',
    ['Former 1960s hippies', 'Wall Street bankers', 'Secret government spies', 'Small-town farmers'],
    'Steven and Elyse Keaton\'s clashes with necktie-wearing Alex made Family Ties an 80s NBC ratings powerhouse.',
  ],
  [
    'tv_alf_planet',
    'MOVIES & TV',
    'Premiering in 1986, the sitcom "ALF" starred a wisecracking, cat-chasing furry alien who crash-landed in the Tanners\' garage from which planet?',
    ['Melmac', 'Ork', 'Krypton', 'Vulcan'],
    'ALF stood for "Alien Life Form," though his real name was Gordon Shumway.',
  ],
  [
    'tv_mash_finale',
    'MOVIES & TV',
    'In February 1983, over 105 million Americans watched "Goodbye, Farewell and Amen", the record-shattering series finale of which show?',
    ['M*A*S*H', 'Happy Days', 'Laverne & Shirley', 'All in the Family'],
    'The M*A*S*H finale remains the most-watched scripted television episode in US history.',
  ],
  [
    'tv_star_trek_tng',
    'MOVIES & TV',
    'Premiering in 1987, "Star Trek: The Next Generation" introduced Patrick Stewart as Captain Jean-Luc Picard aboard which starship?',
    ['USS Enterprise-D', 'USS Voyager', 'USS Defiant', 'USS Discovery'],
    'Picard\'s crisp "Make it so" and android Lt. Commander Data brought Star Trek roaring into a new era.',
  ],
  [
    'tv_ducktales',
    'MOVIES & TV',
    'Launching in 1987 with one of the catchiest theme songs ever written, which Disney cartoon followed Scrooge McDuck and his nephews?',
    ['DuckTales', 'TailSpin', 'Darkwing Duck', 'Gummi Bears'],
    'Huey, Dewey, and Louie hunted treasure across the globe while Scrooge dove into his giant Money Bin.',
  ],
  [
    'tv_transformers',
    'MOVIES & TV',
    'Debuting in 1984, which hit animated series featured heroic Autobots led by Optimus Prime battling Megatron\'s Decepticons?',
    ['The Transformers', 'Voltron', 'G.I. Joe', 'Thundercats'],
    '"More Than Meets the Eye" turned converting robot toys into a blockbuster 80s franchise.',
  ],
  [
    'tv_he_man',
    'MOVIES & TV',
    'Raising his Power Sword in 1983\'s "He-Man and the Masters of the Universe", Prince Adam shouted: "By the power of..." what?',
    ['Grayskull', 'Eternia', 'Thundera', 'Cybertron'],
    'He-Man battled Skeletor every afternoon and closed each episode with a classic moral lesson for kids.',
  ],
  [
    'tv_tmnt_1987',
    'MOVIES & TV',
    'Debuting on TV in December 1987, which pizza-loving quartet of ninja reptiles was named after Renaissance artists?',
    ['Teenage Mutant Ninja Turtles', 'Biker Mice from Mars', 'Street Sharks', 'Battletoads'],
    'Leonardo, Donatello, Raphael, and Michelangelo shouted "Cowabunga!" across late-80s pop culture.',
  ],
  [
    'tv_wonder_years',
    'MOVIES & TV',
    'Premiering in 1988, which nostalgic coming-of-age dramedy followed suburban kid Kevin Arnold growing up in the late 1960s?',
    ['The Wonder Years', 'Growing Pains', 'Who\'s the Boss?', 'Doogie Howser, M.D.'],
    'Fred Savage starred as Kevin, with Daniel Stern providing the warm adult narration.',
  ],
  [
    'tv_married_children',
    'MOVIES & TV',
    'Premiering in 1987 as Fox\'s edgy sitcom hit, "Married... with Children" starred Ed O\'Neill as women\'s shoe salesman whom?',
    ['Al Bundy', 'Dan Conner', 'Carl Winslow', 'Cliff Huxtable'],
    'Al Bundy constantly relived scoring four touchdowns in a single game for Polk High.',
  ],
  [
    'tv_reading_rainbow',
    'MOVIES & TV',
    'Premiering on PBS in 1983, which beloved children\'s book show was hosted by LeVar Burton with the motto "You don\'t have to take my word for it"?',
    ['Reading Rainbow', 'Mister Rogers\' Neighborhood', '3-2-1 Contact', 'Square One TV'],
    'Reading Rainbow won 26 Emmy Awards and inspired millions of 80s kids to love library books.',
  ],
  [
    'tv_peewee_playhouse',
    'MOVIES & TV',
    'Debuting on Saturday mornings in 1986, which zany show featured Chairry, Jambi the Genie, and screaming whenever the "Secret Word" was spoken?',
    ['Pee-wee\'s Playhouse', 'Fraggle Rock', 'Double Dare', 'You Can\'t Do That on Television'],
    'Created by Paul Reubens, Pee-wee\'s Playhouse won 15 Emmy Awards for its wild 80s art direction.',
  ],

  // =========================================================================
  // GAMES & ARCADE (16 questions)
  // =========================================================================
  [
    'game_pacman_1980',
    'GAMES & ARCADE',
    'Released in arcades in 1980 by Namco, which yellow maze-chomping mascot became video gaming\'s first global superstar?',
    ['Pac-Man', 'Q*bert', 'Dig Dug', 'Frogger'],
    'Blinky, Pinky, Inky, and Clyde chased Pac-Man across millions of pizza-parlor and mall cabinets.',
  ],
  [
    'game_donkey_kong_1981',
    'GAMES & ARCADE',
    'In 1981\'s arcade smash "Donkey Kong", what was Mario originally called as he leaped over rolling barrels?',
    ['Jumpman', 'Plumber Pete', 'Red Cap', 'Super Guy'],
    'Designed by Shigeru Miyamoto, Donkey Kong launched both Mario and Nintendo\'s arcade empire.',
  ],
  [
    'game_nes_1985',
    'GAMES & ARCADE',
    'Launching in North America in 1985 with R.O.B. the robot and the Zapper light gun, which 8-bit console revived home video gaming?',
    ['Nintendo Entertainment System (NES)', 'Atari 2600', 'Sega Genesis', 'ColecoVision'],
    'The NES rescued the industry after the 1983 video game crash and sold over 60 million units worldwide.',
  ],
  [
    'game_smb_1985',
    'GAMES & ARCADE',
    'Bundled with the NES, 1985\'s "Super Mario Bros." sent Mario and Luigi across the Mushroom Kingdom to rescue whom?',
    ['Princess Toadstool (Peach)', 'Princess Zelda', 'Pauline', 'Daisy'],
    'World 1-1 of Super Mario Bros. is still taught as a masterclass in intuitive game design.',
  ],
  [
    'game_zelda_1986',
    'GAMES & ARCADE',
    'Released in gleaming gold plastic cartridges, 1987\'s US NES debut of "The Legend of Zelda" pioneered what hardware feature inside the cart?',
    ['Battery-backed save memory', 'Built-in voice synthesizer', 'Motion tilt sensors', 'Dual-screen split view'],
    'An internal lithium battery let players save their quest across Hyrule without writing down long passwords.',
  ],
  [
    'game_tetris_1984',
    'GAMES & ARCADE',
    'Created in 1984 by Soviet programmer Alexey Pajitnov, which falling-tetromino puzzle game became the killer app for 1989\'s Game Boy?',
    ['Tetris', 'Dr. Mario', 'Columns', 'Arkanoid'],
    'Tetris took its name from the Greek prefix "tetra-" (four) and Pajitnov\'s favorite sport, tennis.',
  ],
  [
    'game_gameboy_1989',
    'GAMES & ARCADE',
    'Debuting in 1989 with a pea-green monochrome LCD screen and four AA batteries, what handheld console dominated portable gaming?',
    ['Nintendo Game Boy', 'Atari Lynx', 'Sega Game Gear', 'Game & Watch'],
    'The Game Boy\'s rugged build and 15+ hour battery life crushed bulkier color rivals.',
  ],
  [
    'game_konami_code',
    'GAMES & ARCADE',
    'Famous for granting 30 extra lives in 1988\'s NES hit "Contra", what iconic button sequence starts with "Up, Up, Down, Down..."?',
    ['The Konami Code', 'The Warp Whistle', 'The Turbo Combo', 'The Power Glove'],
    'Up, Up, Down, Down, Left, Right, Left, Right, B, A, Start became gaming\'s most legendary cheat code.',
  ],
  [
    'game_galaga_1981',
    'GAMES & ARCADE',
    'In 1981\'s arcade space shooter "Galaga", letting a boss alien capture your fighter in a tractor beam lets you later unlock what?',
    ['A double-wide Dual Fighter', 'An invincibility shield', 'A warp to stage 50', 'An infinite smart bomb'],
    'Shooting down the boss without hitting your captured ship doubled your firepower—high risk, high reward!',
  ],
  [
    'game_frogger_1981',
    'GAMES & ARCADE',
    'In Konami\'s 1981 arcade hit "Frogger", players first cross a busy highway before hopping across logs and what other floating hazard?',
    ['Diving turtles and alligators', 'Speedboats and sharks', 'Icebergs and whales', 'Submarines and octopuses'],
    'Frogger became so famous that Seinfeld later devoted an entire episode to hauling a Frogger machine across a street.',
  ],
  [
    'game_metroid_1986',
    'GAMES & ARCADE',
    'At the end of 1986-87\'s sci-fi NES adventure "Metroid", speed-running players discovered what surprise twist about armored hero Samus Aran?',
    ['Samus is a woman', 'Samus is a robot', 'Samus is an alien', 'Samus is Ridley\'s twin'],
    'Revealing Samus Aran as one of gaming\'s first female action heroes shocked 1980s players.',
  ],
  [
    'game_oregon_trail_1985',
    'GAMES & ARCADE',
    'Played on Apple II computers in 1980s school labs, which frontier survival game warned players they had died of dysentery?',
    ['The Oregon Trail', 'Where in the World Is Carmen Sandiego?', 'Lemonade Stand', 'Number Munchers'],
    'The 1985 MECC Apple II edition added hunting minigames and river-fording decisions that defined computer class.',
  ],
  [
    'game_carmen_sandiego',
    'GAMES & ARCADE',
    'Debuting in 1985 on home computers with a thick almanac in the box, which detective game chased a red-trench-coat thief around the globe?',
    ['Where in the World Is Carmen Sandiego?', 'Clue Computer Edition', 'King\'s Quest', 'Police Quest'],
    'Players used geography clues from the bundled World Almanac to track down V.I.L.E. henchmen.',
  ],
  [
    'game_dragons_lair_1983',
    'GAMES & ARCADE',
    'Released in arcades in 1983 with hand-drawn Don Bluth animation, "Dragon\'s Lair" ran off what shiny optical format?',
    ['LaserDisc', 'CD-ROM', 'VHS tape', 'Floppy disk'],
    'Players guided Dirk the Daring through interactive cartoon scenes—at a steep 50 cents per play!',
  ],
  [
    'game_punch_out_1987',
    'GAMES & ARCADE',
    'In 1987\'s NES boxing classic "Punch-Out!!", underdog Little Mac trains with Doc Louis before stepping into the ring against Glass Joe, King Hippo, and who else?',
    ['Mike Tyson', 'Rocky Balboa', 'Apollo Creed', 'Hulk Hogan'],
    'Entering the secret password 007-373-5963 jumped straight to the final bout with Mike Tyson.',
  ],
  [
    'game_genesis_1989',
    'GAMES & ARCADE',
    'Launching in North America in August 1989 with the slogan "Genesis does what Nintendon\'t", which Sega console kicked off the 16-bit era?',
    ['Sega Genesis', 'Sega Master System', 'TurboGrafx-16', 'Neo Geo'],
    'Known as the Mega Drive outside North America, it launched bundled with the arcade hit Altered Beast.',
  ],

  // =========================================================================
  // TECH & GADGETS (14 questions)
  // =========================================================================
  [
    'tech_macintosh_1984',
    'TECH & GADGETS',
    'Introduced during a famous Ridley Scott Super Bowl commercial in January 1984, which Apple computer popularized the mouse and desktop icons?',
    ['Apple Macintosh', 'Apple IIc', 'Commodore Amiga', 'IBM PCjr'],
    'The original Macintosh 128K greeted the launch crowd by speaking "Hello, I am Macintosh" out loud.',
  ],
  [
    'tech_c64_1982',
    'TECH & GADGETS',
    'Released in 1982 with 64 KB of RAM and a legendary SID sound chip, which beige keyboard computer became the best-selling single PC model ever?',
    ['Commodore 64', 'ZX Spectrum', 'TRS-80', 'Atari 800'],
    'Over 12 to 17 million Commodore 64 systems were sold, plugging straight into family living-room TVs.',
  ],
  [
    'tech_ibm_pc_1981',
    'TECH & GADGETS',
    'Launched in August 1981 running Microsoft\'s PC-DOS, which personal computer established the open architecture behind modern Windows PCs?',
    ['IBM PC (Model 5150)', 'Apple Lisa', 'Compaq Deskpro', 'Tandy 1000'],
    'Time magazine even named the Personal Computer its "Machine of the Year" for 1982 instead of a person.',
  ],
  [
    'tech_cd_launch_1982',
    'TECH & GADGETS',
    'Co-developed by Sony and Philips and launched in 1982, what shiny 12-centimeter optical format brought laser-read digital audio to stereos?',
    ['The Compact Disc (CD)', 'The MiniDisc', 'The DAT Tape', 'The DVD'],
    'Billy Joel\'s 52nd Street was the first pop album commercially released on CD in October 1982.',
  ],
  [
    'tech_dynatac_brick',
    'TECH & GADGETS',
    'Approved by the FCC in 1983 at nearly $4,000, Motorola\'s DynaTAC 8000X was the first commercial handheld what?',
    ['Cell phone', 'Camcorder', 'GPS receiver', 'Satellite pager'],
    'Weighing nearly 2 pounds, the iconic "brick phone" offered 30 minutes of talk time after a 10-hour charge.',
  ],
  [
    'tech_camcorder_1983',
    'TECH & GADGETS',
    'Introduced in 1983 by Sony and JVC, what shoulder-mounted home-movie gadget combined a video camera and tape recorder into one unit?',
    ['The Camcorder', 'The Polaroid Reel', 'The HandyDisc', 'The Betavision'],
    'Heavy full-size VHS camcorders captured countless shaky 1980s birthday parties and family vacations.',
  ],
  [
    'tech_calculator_watch',
    'TECH & GADGETS',
    'What geek-chic 1980s wrist gadget packed a tiny rubber keypad right beneath its LCD clock so you could do math in class?',
    ['A Casio calculator watch', 'A digital compass watch', 'A solar radio watch', 'A cassette timer watch'],
    'Worn by Marty McFly in Back to the Future, calculator watches were peak 80s futuristic style.',
  ],
  [
    'tech_vhs_vs_betamax',
    'TECH & GADGETS',
    'During the early-1980s videotape format war, which rival home-video cassette format lost out to JVC\'s longer-recording VHS?',
    ['Betamax', 'LaserDisc', '8-Track Video', 'Video CD'],
    'Even though Sony\'s Betamax was slightly smaller, VHS\'s longer recording time and cheaper rentals won the living room.',
  ],
  [
    'tech_midi_1983',
    'TECH & GADGETS',
    'Standardized in 1983, what 4-letter musical interface allowed synthesizers, drum machines, and sequencers from different brands to talk to each other?',
    ['MIDI', 'MP3', 'SYNC', 'WAVE'],
    'Musical Instrument Digital Interface (MIDI) powered the lush layered synth tracks of 1980s pop.',
  ],
  [
    'tech_dot_matrix',
    'TECH & GADGETS',
    'What loud 1980s computer printer buzzed back and forth hammering ink ribbons onto continuous green-and-white tractor-feed paper?',
    ['A dot-matrix printer', 'A thermal fax printer', 'A laser drum plotter', 'An inkjet scanner'],
    'Peeling off the perforated hole-punched strips along both edges of dot-matrix printouts was pure 80s bliss.',
  ],
  [
    'tech_525_floppy',
    'TECH & GADGETS',
    'Before rigid 3.5-inch disks took over, what bendable black square sleeve diskette was inserted into 1980s Apple II and IBM drives?',
    ['A 5.25-inch floppy disk', 'An 8-track cartridge', 'A Zip disk', 'A punch card'],
    'Those truly floppy 5.25-inch disks typically held just 140 KB to 360 KB of data.',
  ],
  [
    'tech_fax_boom',
    'TECH & GADGETS',
    'Using thermal paper rolls that curled up on office desks, what 1980s business machine transmitted scanned documents over phone lines?',
    ['The Fax Machine', 'The Telex Box', 'The Mimeograph', 'The Copy Modem'],
    'By the late 1980s, "Fax it to me!" had become the ultimate fast-paced office catchphrase.',
  ],
  [
    'tech_answering_machine',
    'TECH & GADGETS',
    'Before digital voicemail, what desktop 1980s gadget recorded missed landline phone calls onto tiny microcassettes?',
    ['An answering machine', 'A pager dock', 'A rotary recorder', 'A dictaphone box'],
    'Everyone raced home to check the blinking red message counter—and crafted funny outgoing greetings!',
  ],
  [
    'tech_boombox_d_cells',
    'TECH & GADGETS',
    'Carrying a giant chrome-trimmed 1980s stereo boombox on your shoulder required feeding it up to 8 or 10 massive batteries of what size?',
    ['D-cell batteries', 'AAA batteries', '9-volt blocks', 'Watch coin cells'],
    'Also called a "ghetto blaster," a dual-deck boombox let you dub mixtapes at high speed on the street.',
  ],

  // =========================================================================
  // POP CULTURE & TOYS & FADS (10 questions)
  // =========================================================================
  [
    'toy_rubiks_cube',
    'TOYS & FADS',
    'Taking the world by storm in 1980, what 6-colored twisting puzzle invented by a Hungarian architecture professor sold over 100 million units?',
    ['Rubik\'s Cube', 'Simon', 'Boggle', 'Mastermind'],
    'Frustrated 80s kids who couldn\'t solve Erno Rubik\'s cube famously peeled off the colored stickers instead!',
  ],
  [
    'toy_cabbage_patch',
    'TOYS & FADS',
    'Which soft-sculpted dolls came with unique names and "adoption papers," sparking legendary holiday store stampedes in 1983?',
    ['Cabbage Patch Kids', 'Care Bears', 'My Little Pony', 'Pound Puppies'],
    'Over three million Cabbage Patch Kids were adopted in 1983 alone.',
  ],
  [
    'toy_teddy_ruxpin',
    'TOYS & FADS',
    'Debuting in 1985, which animatronic plush bear moved its eyes and mouth while reading stories played from what hidden inside its back?',
    ['A cassette tape deck', 'A miniature vinyl record', 'A floppy disk slot', 'A Bluetooth chip'],
    'Kids quickly discovered you could pop heavy-metal cassettes into Teddy Ruxpin to make him lip-sync rock songs!',
  ],
  [
    'toy_trapper_keeper',
    'TOYS & FADS',
    'With its noisy Velcro flap and colorful laser-grid folders inside, what Mead notebook binder ruled 1980s school hallways?',
    ['The Trapper Keeper', 'The Binder Blaster', 'The Flexi-Folder', 'The Spiral Vault'],
    'Trapper Keepers held matching folders, pencil pouches, and neon artwork from grades 1 through 12.',
  ],
  [
    'pop_swatch_watch',
    'POP CULTURE',
    'Launched in 1983, which colorful Swiss plastic watch brand inspired 80s teens to wear two or three watches stacked on one wrist?',
    ['Swatch', 'Timex Indiglo', 'Rolex Neon', 'Fossil'],
    'Rubber "Swatch Guards" snapped over the watch face to protect it—and doubled as an extra pop of color.',
  ],
  [
    'pop_members_only',
    'POP CULTURE',
    'With its signature snap-tab collar and shoulder epaulettes, which sleek zip-up jacket brand boasted "When you put it on, something happens"?',
    ['Members Only', 'Starter', 'Patagonia', 'FUBU'],
    'Members Only jackets became one of the most recognizable silhouettes of 1980s fashion.',
  ],
  [
    'pop_new_coke_1985',
    'POP CULTURE',
    'In April 1985, Coca-Cola triggered massive nationwide consumer backlash by changing its 99-year-old recipe to launch what?',
    ['New Coke', 'Crystal Cola', 'Coke Zero', 'Cherry Classic'],
    'Just 79 days later, the company brought back the original formula as "Coca-Cola Classic."',
  ],
  [
    'pop_aerobics_legwarmers',
    'POP CULTURE',
    'Fueled by Jane Fonda\'s 1982 workout VHS tapes, what knitted calf accessories paired with neon leotards and sweatbands?',
    ['Leg warmers', 'Ankle weights', 'Tube socks', 'Stirrup cuffs'],
    'Jane Fonda\'s Workout became the best-selling home video of the early 1980s, selling over 17 million copies.',
  ],
  [
    'toy_speak_spell',
    'TOYS & FADS',
    'Used by E.T. to "phone home" in 1982, what orange-and-yellow Texas Instruments educational toy talked with a robotic synthesized voice?',
    ['Speak & Spell', 'See \'n Say', 'Simon Says', 'Lite-Brite'],
    'Speak & Spell used one of the very first single-chip speech synthesizers available to consumers.',
  ],
  [
    'toy_garbage_pail_kids',
    'TOYS & FADS',
    'Launched by Topps in 1985 as a gross-out parody of Cabbage Patch Kids, what collectible sticker cards were banned in schools nationwide?',
    ['Garbage Pail Kids', 'Wacky Packages', 'Madballs', 'Boglins'],
    'Characters like Adam Bomb and Nasty Nick turned schoolyard trading into a late-80s obsession.',
  ],

  // =========================================================================
  // SCIENCE & WORLD (6 questions)
  // =========================================================================
  [
    'sci_berlin_wall_1989',
    'SCIENCE & WORLD',
    'In November 1989, joyous crowds chipped away at what historic Cold War barrier that had divided a European capital since 1961?',
    ['The Berlin Wall', 'The Iron Bridge', 'The Vienna Gate', 'The Prague Barrier'],
    'The fall of the Berlin Wall on November 9, 1989 paved the way for German reunification.',
  ],
  [
    'sci_columbia_1981',
    'SCIENCE & WORLD',
    'In April 1981, NASA launched the first orbital flight of a reusable winged spacecraft—Space Shuttle what?',
    ['Columbia', 'Discovery', 'Atlantis', 'Endeavour'],
    'Commanded by John Young and piloted by Robert Crippen, STS-1 ushered in the 30-year Space Shuttle era.',
  ],
  [
    'sci_sally_ride_1983',
    'SCIENCE & WORLD',
    'Aboard Space Shuttle Challenger in June 1983, who made history as the first American woman to fly in space?',
    ['Sally Ride', 'Mae Jemison', 'Christa McAuliffe', 'Peggy Whitson'],
    'Physicist Sally Ride flew two shuttle missions and later founded Sally Ride Science to inspire students.',
  ],
  [
    'sci_titanic_1985',
    'SCIENCE & WORLD',
    'In September 1985, oceanographer Robert Ballard\'s deep-sea team discovered the long-lost wreck of what famous ocean liner?',
    ['RMS Titanic', 'RMS Lusitania', 'SS Andrea Doria', 'HMHS Britannic'],
    'Found 12,500 feet beneath the North Atlantic, Titanic was confirmed to have split in two when it sank in 1912.',
  ],
  [
    'sci_voyager_neptune',
    'SCIENCE & WORLD',
    'Completing its "Grand Tour" of the outer planets in the 1980s, NASA\'s Voyager 2 flew past Saturn, Uranus, and finally which blue ice giant in 1989?',
    ['Neptune', 'Pluto', 'Jupiter', 'Mercury'],
    'Voyager 2 remains the only spacecraft ever to have visited Uranus (1986) and Neptune (1989).',
  ],
  [
    'sci_mt_st_helens_1980',
    'SCIENCE & WORLD',
    'In May 1980, which volcano in Washington State erupted dramatically, blasting over 1,300 feet off its summit?',
    ['Mount St. Helens', 'Mount Rainier', 'Mount Hood', 'Mount Shasta'],
    'The May 18, 1980 eruption sent an ash plume 15 miles high and was the most destructive volcanic event in US history.',
  ],
]);
