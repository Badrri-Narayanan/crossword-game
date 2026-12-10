/*
 * Word bank: one entry per line as "ANSWER|Clue".
 * Multi-word answers keep their spaces ("BLACK HOLE") so the clue can show the enumeration (5,4).
 * Answers must be 3–11 letters once spaces are removed; the generator check enforces it.
 */
(function (root) {
  'use strict';

  const RAW_TOPICS = [
    {
      id: 'tech', name: 'Tech & Code', icon: '💻',
      words: `
PIXEL|Smallest unit of a digital image
ARRAY|Ordered, indexed collection of elements
STACK|Last-in, first-out data structure
QUEUE|First-in, first-out data structure
CLOUD|Remote servers reached over the internet
PARSE|Analyse text into its grammatical parts
NODE|Point in a network or tree
LOGIC|Boolean reasoning behind circuits
PYTHON|Language named after a British comedy troupe
JAVA|Language whose name is also slang for coffee
COMPILER|Translates source code into machine code
BUG|Error in a program
DEBUG|Hunt down and fix errors
LOOP|Block of code that repeats
VARIABLE|Named storage for a value
FUNCTION|Reusable named block of code
BINARY|Base-two number system
BYTE|Eight bits
CACHE|Fast storage for recently used data
SERVER|Machine that answers client requests
ROUTER|Device that forwards packets between networks
FIREWALL|Network barrier that filters traffic
KERNEL|Core of an operating system
LINUX|Open-source kernel created by Linus Torvalds
BRANCH|Parallel line of development in version control
MERGE|Combine two branches
SYNTAX|Grammar rules of a programming language
ALGORITHM|Step-by-step procedure for solving a problem
RECURSION|When a function calls itself
BOOLEAN|True-or-false data type
INTEGER|Whole-number data type
STRING|Sequence of characters
DATABASE|Organised store of structured data
QUERY|Request for data from a database
CURSOR|Blinking text-position marker
ENCRYPT|Scramble data so only key-holders can read it
PASSWORD|Secret string used to log in
KEYBOARD|Typing input device
LAPTOP|Portable computer
EMAIL|Electronic message
WIFI|Wireless networking standard
ROBOT|Programmable machine that carries out tasks`
    },
    {
      id: 'space', name: 'Space & Astronomy', icon: '🚀',
      words: `
ORBIT|Curved path around a star or planet
SOLAR|Relating to the Sun
COMET|Icy body with a glowing tail
LUNAR|Relating to the Moon
TITAN|Saturn's largest moon
GALAXY|Vast system of billions of stars
NEBULA|Interstellar cloud of gas and dust
ASTEROID|Rocky body orbiting the Sun, often between Mars and Jupiter
METEOR|Shooting star
ECLIPSE|When one body blocks the light of another
MARS|The Red Planet
VENUS|Hottest planet in the Solar System
JUPITER|Largest planet in the Solar System
SATURN|Ringed planet, sixth from the Sun
URANUS|Ice giant that spins on its side
NEPTUNE|Outermost planet of the Solar System
MERCURY|Planet closest to the Sun
PLUTO|Dwarf planet reclassified in 2006
QUASAR|Extremely luminous active galactic nucleus
PULSAR|Rapidly spinning neutron star that emits beams
SUPERNOVA|Explosive death of a massive star
COSMOS|The universe seen as an ordered whole
ROCKET|Vehicle propelled by expelling exhaust
ASTRONAUT|Space traveller
TELESCOPE|Instrument for viewing distant objects
GRAVITY|Force that keeps planets in orbit
HUBBLE|Space telescope launched in 1990
CRATER|Bowl-shaped impact scar
EUROPA|Icy moon of Jupiter with a hidden ocean
LIGHT YEAR|Distance light travels in a year
BLACK HOLE|Region whose gravity even light cannot escape
ORION|Constellation known as the Hunter
SIRIUS|Brightest star in the night sky
SATELLITE|Object that orbits a planet
MILKY WAY|Hazy band of starlight that is our home
ZODIAC|Band of twelve constellations along the ecliptic`
    },
    {
      id: 'science', name: 'Science', icon: '🧪',
      words: `
ATOM|Basic unit of a chemical element
PROTON|Positively charged nuclear particle
NEUTRON|Uncharged nuclear particle
ELECTRON|Negatively charged particle
MOLECULE|Two or more atoms bonded together
OXYGEN|Element with symbol O
CARBON|Element at the heart of organic chemistry
HELIUM|Light gas that makes voices squeaky
NEON|Noble gas used in glowing signs
IRON|Element with symbol Fe
GOLD|Element with symbol Au
SODIUM|Element with symbol Na
ENZYME|Protein that speeds up a reaction in the body
CELL|Basic unit of life
GENE|Unit of heredity
DNA|Molecule carrying genetic instructions
PHOTON|Particle of light
ENERGY|Capacity to do work
FORCE|A push or a pull
MASS|Amount of matter in an object
VELOCITY|Speed in a given direction
MAGNET|Object that attracts iron
ACID|Substance with a pH below 7
ALKALI|Base that dissolves in water
CATALYST|Speeds up a reaction without being used up
FOSSIL|Preserved remains of ancient life
EVOLUTION|Darwin's theory of change over generations
OSMOSIS|Diffusion of water across a membrane
ISOTOPE|Form of an element with a different number of neutrons
NEWTON|SI unit of force
VOLT|Unit of electric potential
LASER|Device that emits a coherent beam of light
PRISM|Glass that splits white light into a spectrum
QUARK|Fundamental particle inside protons
PLASMA|The fourth state of matter
CHLOROPHYLL|Green pigment in plants
BACTERIA|Single-celled microbes without a nucleus
MICROSCOPE|Instrument for viewing tiny objects`
    },
    {
      id: 'geo', name: 'World Geography', icon: '🌍',
      words: `
NILE|Long African river flowing into the Mediterranean
AMAZON|South American river with the largest flow
SAHARA|Largest hot desert
EVEREST|Highest mountain above sea level
ALPS|Mountain range home to Mont Blanc
ANDES|Longest continental mountain range
ANTARCTICA|Coldest continent
AFRICA|Continent with the most countries
ASIA|Largest continent
PACIFIC|Largest ocean
ATLANTIC|Ocean between the Americas and Europe
ARCTIC|Ocean around the North Pole
CANADA|Country with the longest coastline
BRAZIL|Largest country in South America
EGYPT|Country home to the Great Pyramid of Giza
JAPAN|Island nation whose capital is Tokyo
CHINA|Country of the Great Wall
AUSTRALIA|Country that is also a continent
PERU|Country home to Machu Picchu
ICELAND|Nordic island of fire and ice
NORWAY|Country famous for its fjords
KENYA|East African country whose capital is Nairobi
PARIS|Capital of France
ROME|Capital of Italy
CAIRO|Capital of Egypt
LIMA|Capital of Peru
OSLO|Capital of Norway
TOKYO|Capital of Japan
MADRID|Capital of Spain
BERLIN|Capital of Germany
OTTAWA|Capital of Canada
DANUBE|River flowing through Vienna and Budapest
VOLCANO|Mountain that can erupt
ISLAND|Land surrounded by water
EQUATOR|Imaginary line at zero degrees latitude
TUNDRA|Treeless, frozen biome
FJORD|Narrow sea inlet between steep cliffs
DELTA|Fan of sediment at a river mouth
PENINSULA|Land almost surrounded by water
ARCHIPELAGO|Chain or group of islands`
    },
    {
      id: 'history', name: 'History', icon: '🏛️',
      words: `
PHARAOH|Ruler of ancient Egypt
PYRAMID|Monumental tomb at Giza
CAESAR|Julius, assassinated on the Ides of March
NAPOLEON|French emperor exiled to Elba
WATERLOO|1815 battle that ended the Hundred Days
VIKING|Norse seafaring raider
KNIGHT|Armoured medieval warrior
CASTLE|Fortified medieval residence
EMPIRE|Group of lands under one sovereign
DYNASTY|Line of hereditary rulers
REVOLUTION|Overthrow of a government
TREATY|Formal agreement between states
SPARTA|Greek city-state famed for its warriors
ATHENS|Birthplace of democracy
TROY|City besieged in Homer's Iliad
AZTEC|Empire based at Tenochtitlan
INCA|Andean empire that built Machu Picchu
MAYA|Mesoamerican civilisation known for its calendar
COLUMBUS|Explorer who reached the Americas in 1492
MAGNA CARTA|1215 English charter limiting royal power
RENAISSANCE|European rebirth of art and learning
CRUSADE|Medieval religious military campaign
SAMURAI|Japanese warrior class
SHOGUN|Japanese military ruler
TSAR|Russian emperor
CLEOPATRA|Last active ruler of Ptolemaic Egypt
LINCOLN|US president who issued the Emancipation Proclamation
GANDHI|Leader of India's nonviolent independence movement
CHURCHILL|Britain's prime minister for most of World War II
BERLIN WALL|Barrier that fell in 1989
PAPYRUS|Ancient Egyptian writing material
FEUDAL|Medieval system of lords and vassals
ARMADA|Spanish fleet defeated in 1588
COLONY|Territory settled and ruled by a distant power
MONARCH|Sovereign head of state, such as a king
GLADIATOR|Roman arena fighter`
    },
    {
      id: 'nature', name: 'Animals & Nature', icon: '🐾',
      words: `
TIGER|Largest wild cat
LION|Big cat whose group is called a pride
ELEPHANT|Largest land animal
GIRAFFE|Tallest land animal
ZEBRA|Striped African equine
PENGUIN|Flightless seabird of the Southern Hemisphere
DOLPHIN|Intelligent marine mammal that uses echolocation
WHALE|The blue one is the largest animal ever
SHARK|Fish with a cartilage skeleton and rows of teeth
OCTOPUS|Eight-armed cephalopod
EAGLE|Bird of prey on the US seal
OWL|Nocturnal bird that can turn its head a long way round
PARROT|Colourful bird that can mimic speech
KANGAROO|Hopping Australian marsupial
KOALA|Eucalyptus-eating marsupial
PANDA|Bamboo-eating bear from China
CHEETAH|Fastest land animal
GORILLA|Largest primate
CAMEL|Desert animal with one or two humps
BEAVER|Dam-building rodent
FOX|Cunning red canid
WOLF|Pack-hunting ancestor of the dog
BUTTERFLY|Insect that emerges from a chrysalis
SPIDER|Eight-legged web spinner
OAK|Tree that grows from an acorn
MAPLE|Tree whose leaf is on Canada's flag
CACTUS|Spiny desert plant
FERN|Ancient plant that reproduces by spores
CORAL|Reef-building marine animal
TORTOISE|Slow land reptile with a shell
FROG|Amphibian that starts life as a tadpole
SALMON|Fish that swims upstream to spawn
HIBERNATE|Spend the winter dormant
MIGRATE|Travel seasonally to a new region
RAINFOREST|Dense, wet tropical woodland
CHAMELEON|Lizard that changes colour`
    },
    {
      id: 'food', name: 'Food & Cooking', icon: '🍜',
      words: `
PASTA|Italian staple such as penne or fusilli
PIZZA|Neapolitan flatbread with toppings
SUSHI|Japanese vinegared-rice dish
TACO|Folded tortilla with a filling
CURRY|Spiced dish from South Asia
BAGEL|Ring-shaped bread roll that is boiled before baking
CROISSANT|Flaky crescent-shaped pastry
BAGUETTE|Long French loaf
CHEESE|Food made from curdled milk
BUTTER|Churned dairy spread
GARLIC|Pungent bulb said to ward off vampires
ONION|Bulb that makes you cry when chopped
BASIL|Key herb in pesto
SAFFRON|Costly spice from crocus flowers
CINNAMON|Spice made from tree bark
VANILLA|Flavour from orchid pods
CHOCOLATE|Treat made from cacao
AVOCADO|Fruit mashed into guacamole
MANGO|Tropical fruit, the national fruit of India
BANANA|Curved yellow fruit
LEMON|Sour yellow citrus
TOMATO|Fruit at the heart of ketchup
RAMEN|Japanese noodle soup
PAELLA|Spanish rice dish from Valencia
HUMMUS|Chickpea dip made with tahini
OMELETTE|Folded egg dish
PANCAKE|Flat batter cake flipped in a pan
WAFFLE|Grid-patterned batter cake
SOUFFLE|Puffed baked egg dish
SIMMER|Cook just below boiling
SAUTE|Fry quickly in a little fat
WHISK|Beat eggs vigorously
BAKE|Cook in an oven
ESPRESSO|Concentrated shot of coffee
HONEY|Sweet substance made by bees
KIMCHI|Korean fermented cabbage
DUMPLING|Parcel of dough with a filling`
    },
    {
      id: 'sports', name: 'Sports & Games', icon: '⚽',
      words: `
SOCCER|Football, as Americans call it
TENNIS|Sport of love, deuce and advantage
GOLF|Sport with tees, greens and birdies
CRICKET|Sport with wickets and overs
RUGBY|Sport with scrums and tries
HOCKEY|Sport played with sticks and a puck
BASEBALL|Sport with innings and home runs
BOXING|Sport fought in a ring with gloves
CHESS|Board game that ends in checkmate
SKIING|Sliding downhill on two planks
SURFING|Riding ocean waves on a board
ARCHERY|Sport of bow and arrow
FENCING|Sport with foils and sabres
CYCLING|Sport of the Tour de France
MARATHON|Race of about 42 kilometres
SPRINT|Short all-out race
RELAY|Race with baton handovers
OLYMPICS|Games with five interlocking rings
REFEREE|Official who enforces the rules
STADIUM|Large sports arena
TROPHY|Cup awarded to the winner
MEDAL|Gold, silver or bronze award
JUDO|Japanese martial art meaning "gentle way"
KARATE|Martial art of empty-hand strikes
SLALOM|Zigzag ski race through gates
VOLLEYBALL|Sport of spikes and blocks over a net
BADMINTON|Racket sport played with a shuttlecock
DRIBBLE|Bounce or nudge the ball while moving
PENALTY|Punishment for a foul
UMPIRE|Cricket or baseball official
DUNK|Slam the ball through the hoop
CHECKMATE|Chess position that ends the game`
    },
    {
      id: 'music', name: 'Music', icon: '🎵',
      words: `
PIANO|Instrument with 88 keys
GUITAR|Six-stringed instrument
VIOLIN|Highest-pitched bowed string instrument in the orchestra
CELLO|Bowed string instrument played seated
DRUMS|Percussion kit
FLUTE|Woodwind instrument held sideways
TRUMPET|Brass instrument with three valves
TUBA|Largest brass instrument
HARP|Plucked instrument with many strings in a frame
OBOE|Double-reed woodwind that tunes the orchestra
MELODY|A tune
HARMONY|Notes sounded together pleasingly
RHYTHM|Pattern of beats
TEMPO|Speed of a piece
CHORD|Three or more notes played together
OCTAVE|Interval of eight notes
SYMPHONY|Large orchestral work, often in four movements
OPERA|Drama set to music
CONCERTO|Work for soloist and orchestra
SONATA|Instrumental composition, often in several movements
JAZZ|Genre born in New Orleans
BLUES|Genre built on twelve-bar progressions
REGGAE|Jamaican genre popularised by Bob Marley
TENOR|High male singing voice
SOPRANO|Highest female singing voice
CHOIR|Group of singers
MOZART|Composer of The Magic Flute
BEETHOVEN|Composer who wrote masterpieces while deaf
BACH|Baroque composer of the Brandenburg Concertos
CONDUCTOR|Leader with a baton
ENCORE|Extra song demanded by the audience
LYRICS|Words of a song
ALBUM|Collection of recorded tracks
XYLOPHONE|Percussion instrument of wooden bars`
    },
    {
      id: 'books', name: 'Books & Film', icon: '🎬',
      words: `
NOVEL|Long work of fiction
POETRY|Writing in verse
SONNET|Fourteen-line poem
HAIKU|Japanese poem of 5-7-5 syllables
HAMLET|Shakespeare's Prince of Denmark
MACBETH|Shakespeare's Scottish play
ODYSSEY|Homer's epic of a long voyage home
DRACULA|Bram Stoker's vampire count
SHERLOCK|Detective of 221B Baker Street
WATSON|Holmes's loyal companion
ORWELL|Author of Nineteen Eighty-Four
AUSTEN|Author of Pride and Prejudice
DICKENS|Author of Oliver Twist
TOLKIEN|Author of The Hobbit
PLOT|Sequence of events in a story
HERO|Protagonist
VILLAIN|Antagonist
CHAPTER|Section of a book
SEQUEL|Follow-up story
TRILOGY|Set of three related works
DIRECTOR|Person who guides a film's making
OSCAR|Academy Award statuette
CINEMA|Movie theatre
SCRIPT|Written text of a film
COMEDY|Genre meant to amuse
TRAGEDY|Drama with a disastrous ending
FABLE|Moral tale, often featuring animals
MYSTERY|Whodunit genre
LIBRARY|Building for borrowing books
AUTHOR|Writer
CAMEO|Brief appearance by a famous person
ANIMATION|Film made from drawn or modelled frames
BESTSELLER|Book that flies off the shelves`
    },
    {
      id: 'art', name: 'Art & Design', icon: '🎨',
      words: `
CANVAS|Fabric surface for oil painting
EASEL|Stand that holds a painting
PALETTE|Board for mixing paint
FRESCO|Painting on wet plaster
MOSAIC|Picture made from small tiles
SCULPTURE|Three-dimensional artwork
MARBLE|Stone of Michelangelo's David
LOUVRE|Paris museum home to the Mona Lisa
PICASSO|Co-founder of Cubism
MONET|Painter of the Water Lilies series
DALI|Surrealist known for melting clocks
CUBISM|Movement of fragmented geometric forms
BAROQUE|Ornate 17th-century style
GOTHIC|Style of pointed arches and flying buttresses
PORTRAIT|Picture of a person
LANDSCAPE|Painting of scenery
SKETCH|Rough drawing
PASTEL|Soft, chalky crayon
INK|Fluid for pens and calligraphy
ORIGAMI|Japanese art of paper folding
POTTERY|Ceramics shaped on a wheel
KILN|Oven for firing clay
GALLERY|Space for exhibiting art
HUE|A pure colour
TEXTURE|Surface feel or appearance
SYMMETRY|Balanced mirror-image proportions
COLLAGE|Artwork of pasted-on pieces
ETCHING|Print made from an acid-bitten plate
STENCIL|Cut-out template for painting
MURAL|Painting on a wall
VERMEER|Painter of Girl with a Pearl Earring
VAN GOGH|Painter of The Starry Night`
    },
    {
      id: 'myth', name: 'Mythology', icon: '🔱',
      words: `
ZEUS|King of the Greek gods
HERA|Queen of Olympus
ATHENA|Greek goddess of wisdom
APOLLO|Greek god of music and light
POSEIDON|Greek god of the sea
HADES|Greek ruler of the underworld
ARES|Greek god of war
HERMES|Winged messenger of the gods
ODIN|All-father of Norse myth
THOR|Norse god of thunder
LOKI|Norse trickster god
VALHALLA|Hall of slain warriors
MEDUSA|Gorgon with snakes for hair
PEGASUS|Winged horse
HERCULES|Hero of the twelve labours
ACHILLES|Hero with a vulnerable heel
MINOTAUR|Bull-headed monster in the labyrinth
CENTAUR|Half human, half horse
CYCLOPS|One-eyed giant
PHOENIX|Bird reborn from its ashes
HYDRA|Many-headed serpent
SPHINX|Riddling creature with a lion's body
ANUBIS|Jackal-headed Egyptian god
OSIRIS|Egyptian god of the afterlife
OLYMPUS|Home of the Greek gods
NYMPH|Nature spirit
ORACLE|Prophetic voice at Delphi
UNICORN|Horned horse of legend
DRAGON|Fire-breathing winged beast
VALKYRIE|Chooser of the slain in Norse myth
ATLAS|Titan who holds up the sky
PROMETHEUS|Titan who stole fire for humanity`
    },
    {
      id: 'body', name: 'Human Body', icon: '🩺',
      words: `
HEART|Organ that pumps blood
LUNG|Organ for breathing
LIVER|Largest internal organ
KIDNEY|Organ that filters blood into urine
BRAIN|Organ of thought
SKIN|Largest organ of the body
SKULL|Bony case for the brain
FEMUR|Thigh bone, the longest in the body
SPINE|Backbone
RIB|Curved bone protecting the chest
MUSCLE|Tissue that contracts
TENDON|Connects muscle to bone
NERVE|Fibre that carries signals
ARTERY|Vessel carrying blood away from the heart
VEIN|Vessel carrying blood back to the heart
RETINA|Light-sensitive layer of the eye
CORNEA|Clear front surface of the eye
PUPIL|Black centre of the eye
ENAMEL|Hardest substance in the body
INSULIN|Hormone that regulates blood sugar
VITAMIN|Essential micronutrient
PROTEIN|Macronutrient built from amino acids
VACCINE|Primes the immune system
PULSE|Throb of the heartbeat
SLEEP|Nightly rest
STOMACH|Digestive sac
THUMB|Opposable digit
ELBOW|Joint midway up the arm
KNEE|Joint with a cap
ANKLE|Joint above the foot
SKELETON|Framework of bones
NEURON|Nerve cell
HORMONE|Chemical messenger in the blood
DIGESTION|Breaking down food
ADRENALINE|Fight-or-flight hormone`
    },
    {
      id: 'words', name: 'Words & Language', icon: '📝',
      words: `
NOUN|Person, place or thing
VERB|Action word
ADJECTIVE|Describing word
ADVERB|Modifies a verb, often ending in -ly
PRONOUN|Word such as "she" or "they"
SYNONYM|Word with the same meaning
ANTONYM|Word with the opposite meaning
IDIOM|Expression like "raining cats and dogs"
PUN|Play on words
RHYME|Matching sound at the end of words
PALINDROME|Reads the same backwards
ANAGRAM|Word formed by rearranging letters
ACRONYM|Abbreviation like NASA, said as a word
SYLLABLE|Unit of pronunciation
VOWEL|A, E, I, O or U
ALPHABET|Ordered set of letters
GRAMMAR|Rules of a language
DIALECT|Regional variety of a language
LATIN|Language of ancient Rome
SANSKRIT|Classical language of ancient India
ESPERANTO|Constructed language created by Zamenhof
SLANG|Informal vocabulary
PROVERB|Short traditional saying
METAPHOR|Figure of speech calling one thing another
SIMILE|Comparison using "like" or "as"
ELLIPSIS|Three dots that signal an omission
COMMA|Punctuation mark for a short pause
HYPHEN|Short dash that joins words
APOSTROPHE|Mark showing possession or omission
DICTIONARY|Book of words and definitions
THESAURUS|Book of synonyms
FLUENT|Speaking a language with ease`
    },
    {
      id: 'weather', name: 'Weather & Earth', icon: '⛈️',
      words: `
TORNADO|Violent rotating column of air
HURRICANE|Atlantic tropical cyclone
MONSOON|Seasonal wind that brings heavy rain
THUNDER|Sound that follows lightning
LIGHTNING|Electric discharge in a storm
RAINBOW|Arc of colours after rain
DROUGHT|Long period without rain
BLIZZARD|Severe snowstorm
FOG|Cloud at ground level
HAIL|Balls of ice falling from clouds
DEW|Morning moisture on grass
FROST|Ice crystals on cold surfaces
BREEZE|Gentle wind
CLIMATE|Long-term weather pattern
GLACIER|Slow-moving river of ice
EARTHQUAKE|Sudden shaking of the ground
TSUNAMI|Giant wave caused by an undersea upheaval
LAVA|Molten rock on the surface
MAGMA|Molten rock below the surface
CANYON|Deep gorge carved by a river
GEYSER|Hot spring that erupts periodically
AVALANCHE|Snow sliding down a mountain
EROSION|Wearing away by wind and water
HUMIDITY|Moisture in the air
BAROMETER|Instrument that measures air pressure
OZONE|Gas layer that absorbs ultraviolet light
CYCLONE|Rotating storm system
SEASON|Spring, summer, autumn or winter
EQUINOX|When day and night are about equal
SOLSTICE|Longest or shortest day of the year`
    }
  ];

  function parseEntry(line, topicId) {
    const [rawAnswer, clue] = line.split('|');
    const display = rawAnswer.trim().toUpperCase();
    const parts = display.split(/\s+/);
    return {
      answer: parts.join(''),
      display,
      enumeration: `(${parts.map((p) => p.length).join(',')})`,
      clue: clue.trim(),
      topic: topicId
    };
  }

  const TOPICS = RAW_TOPICS.map((t) => ({
    id: t.id,
    name: t.name,
    icon: t.icon,
    words: t.words.trim().split('\n').filter(Boolean).map((line) => parseEntry(line, t.id))
  }));

  const MIXED = { id: 'mixed', name: 'General Knowledge (Mixed)', icon: '🎲' };

  function getTopic(id) {
    return TOPICS.find((t) => t.id === id) || null;
  }

  function topicName(id) {
    if (id === MIXED.id) return MIXED.name;
    const t = getTopic(id);
    return t ? t.name : id;
  }

  function wordsFor(topicId) {
    if (topicId !== MIXED.id) return getTopic(topicId).words;
    const seen = new Set();
    const all = [];
    TOPICS.forEach((t) => t.words.forEach((w) => {
      if (!seen.has(w.answer)) {
        seen.add(w.answer);
        all.push(w);
      }
    }));
    return all;
  }

  root.CW = root.CW || {};
  root.CW.words = { TOPICS, MIXED, getTopic, topicName, wordsFor };
})(typeof self !== 'undefined' ? self : globalThis);
