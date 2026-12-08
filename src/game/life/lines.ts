// What the archipelago says on the zone channel: data with tags, chosen by director.ts.
// Every line is Driftwood's own: sailors, castaways and the folk of Port Barnacle, Stiltwick,
// Castaway Camp and Lanternroot. Templates fill from the event:
// {boss} {rare} {place} {level} {hap} {site} {quest} {name} {foe}.

export type Topic =
  // chatter, chosen when nothing has happened
  | 'banter' | 'sea' | 'fish' | 'fire' | 'shop' | 'fight' | 'deep' | 'lfg' | 'folk' | 'nightTalk'
  // reactions to the world
  | 'night' | 'dawn' | 'tideLow' | 'tideHigh' | 'storm' | 'stormEnd' | 'rare' | 'hapStart' | 'hapWon' | 'hapLost' | 'caught' | 'freed' | 'fitted' | 'sailorDing'
  // reactions to you (these count on the unread badge)
  | 'boss' | 'ding' | 'death' | 'discover' | 'greet' | 'questDone';

/** Topics spoken to the hero: their lines are meant for you. */
export const TO_YOU: ReadonlySet<Topic> = new Set<Topic>(['boss', 'ding', 'death', 'discover', 'greet', 'questDone', 'hapWon', 'freed', 'fitted']);

export interface LineDef {
  id: string;
  topic: Topic;
  text: string;
  /** the hero's levels it suits (a line about the Trench is not for a level 2) */
  band?: readonly [number, number];
  /** said by this one of the folk (an NPC id) */
  folk?: string;
  /** said only by this sailor */
  by?: string;
}

const out: LineDef[] = [];
const add = (topic: Topic, lines: string[], tags: Omit<LineDef, 'id' | 'topic' | 'text'> = {}): void => {
  for (const text of lines) out.push({ id: `${topic}${out.length}`, topic, text, ...tags });
};
const LOW = [1, 5] as const, MID = [5, 11] as const, HIGH = [11, 20] as const;

// ---------------------------------------------------------------- talk when nothing is happening
add('banter', [
  'Anyone else get pinched on the ankle by a Sand Scuttler today? Just me? Grand.',
  'Biscuit Gulls took my lunch again. Not some of it. All of it. And the napkin.',
  'If you see a hat floating off the Stepping Sands, it is mine. Leave it. It wants to be free.',
  'Nana Koa told me to eat something. I said I had. She said "properly". She was right.',
  'Puddle Jellies wobble when you look at them. I think they are shy. I also think they sting.',
  'Pip made me a title for beating a crab. "Shell Shocked". I am having it stitched on my sail.',
  'First time sailing past Twin Palms I waved at the hammock. Nobody in it. Waved anyway.',
  'Tip for the new ones: the camp fire mends you faster than you would think. Sit down a bit.',
], { band: LOW });
add('banter', [
  'Barnacle Bruisers hit like a dropped anvil. Roll out of the slam, do not argue with it.',
  'Lighthouse Rock has more steps than it has any right to. My legs are still counting.',
  'Snapjaws in the Gullwing Shoals. Keep your toes in the boat.',
  'Bilge Deckhands sing while they fight. Badly. It is the worst part.',
  'Granny Wren fed me three bowls of chowder and called it "a light snack".',
  'Stiltwick at sunset. Lanterns on every stack. Worth the crabs to get there.',
  'Pufferpops pop. I know. I know. But they really pop.',
  'Somebody told me the Marigold groans at low tide. It does. It is horrible. Go look.',
], { band: MID });
add('banter', [
  'Mossback Isle has more teeth per square metre than anywhere I have sailed.',
  'Tigerfins circle twice before they bite. Count to two and get out of the water.',
  'Gull Corsairs buried their loot at Skull Cove and then forgot where. Classic Corsairs.',
  'Ash Hawks come out of the sun on Emberpeak. Keep the mountain at your back.',
  'Kelp Stalkers stand very still. Then they do not. That is all I have to say about Kelp Stalkers.',
  'The Drowned Fleet down below is every ship the Maelstrom ever ate. Mine is not down there. Yet.',
  'Last Light rings its bell for nobody now. I rang it once. Felt like the sea held its breath.',
], { band: HIGH });
add('banter', [
  'Is it just me or does the planet look closer today?',
  'The tide here goes out like it forgot something and comes back like it remembered.',
  'Somebody painted a smiley face on Turtle Rock. It has not complained.',
  'Juno is still trying to paint the shallows. Says the blue keeps moving. It does, Juno.',
  'Fresh-ish fish at Marisol\'s stall in Port Barnacle. Leaning towards "ish".',
  'Barnaby at the Soggy Biscuit says the biscuits are soggy on purpose. Tradition.',
  'Quill\'s map of the Stepping Sands has three sandbars that are not there and one that is a whale.',
  'Rook is lifting crates on the quay again. I think he just likes crates.',
  'Who keeps ringing the tide bell on the Atoll at midnight? The crabs are getting confused.',
  'Pro tip: whistle and your boat comes. Took me a week to learn that. A long, wet week.',
  'Old Salt Margo says the sea is older than the rings. I believe her. She is very convincing.',
  'Captain Ines judged my knots today. Two out of ten. Generous.',
]);
add('nightTalk', [
  'Planet\'s bright tonight. Makes the sea look like milk.',
  'Cold lanterns on the south beach again. Nobody holding them. I am staying in the boat.',
  'Night sailing tip: follow the lighthouse beam home. Unless it is dark. Then follow Fitch\'s swearing.',
  'Stars, the rings, and a gull that will not stop staring at me. Lovely night.',
  'Lanterns are lit all along the Port Barnacle quay. Somebody does that every dusk. Bless them.',
  'I swear something big just swam under me. Under the sea. Under the floor of the sea.',
]);

// ---------------------------------------------------------------- what a sailor says about what they are doing
add('sea', [
  'Running before the wind past Twin Palms. Anyone want a race?',
  'Out on the water. The swell is lovely today. My stomach disagrees.',
  'Sailing to Port Barnacle. Anyone need anything brought back? Not fish. Too many fish.',
  'The flying fish are racing my bow again. They are winning.',
  'Dolphin off the starboard side! It is showing off. I am letting it.',
  'Tacking past the Gullwing Shoals. Watching for reef teeth. And actual teeth.',
  'Wind is up. The sea is sparkling. Somebody tell my boss I am not coming back.',
]);
add('fish', [
  'Fishing off the camp dock. Caught a boot. It is a nice boot.',
  'Something is nibbling. Something always nibbles. Nothing ever bites.',
  'Fish are biting at the dock. One bit me. That counts.',
  'Quiet on the dock today. Just me, the line, and a gull with opinions.',
  'Caught a snapper this big. No, bigger. Fine, this big.',
]);
add('fire', [
  'Sat by Nana\'s fire. She has given me tea, a blanket and a lecture.',
  'Warming my hands at camp. Kettle is on. It is always on.',
  'Pip is telling ghost stories at the fire. They are mostly about crabs.',
  'Resting at the camp fire. If anyone needs me I am asleep sitting up.',
]);
add('shop', [
  'Odessa charged me a mooring fee for a boat that was not moored. Still paid.',
  'Tully says my hull is "basically fine". Basically.',
  'Buying coconuts in Port Barnacle. Stocking up. Not for any reason. Okay, the Snapjaws.',
  'Tully has a broad sail in. Costs a fortune and it is worth it.',
  'Port Barnacle market is busy today. Smells like fish and good decisions.',
]);
add('fight', [
  'Clearing Scuttlers off the beach. They keep coming back. So do I.',
  'Something is fighting me on the shore. I am winning. Mostly. Shush.',
  'Ow. Ow. Got it. Ow.',
  'If anyone hears shouting by the shore, that is me winning.',
]);
add('deep', [
  'First time under the sea floor. The sky is water. I need a sit down.',
  'Lanternroot\'s lanterns hang from the island above. Mote sold me a boot that fell through.',
  'Whale just swam over Lanternroot. The whole ceiling went dark. Everyone waved.',
  'Glimmerfolk glow when they are happy. Dim glows all the time. Lovely kid.',
], { band: [9, 20] });
add('lfg', [
  'Anyone heading to Lighthouse Rock? Keeper Fitch needs a hand and I need company.',
  'Looking for one more for the Marigold at low tide. Bring something that hits hard.',
  'Who is up for Skull Cove? I will bring snacks. Gull Corsairs hate snacks.',
  'Group for the Grinning Gull? I will steer, you board. Someone has to do the swinging.',
  'Need a diver for the Coral Gardens. Must hold breath. Must not panic. Mostly the second one.',
  'LF1M Emberpeak. Fire resistance a plus. Eyebrows optional.',
]);

// ---------------------------------------------------------------- the folk of the isles
add('folk', ['Kettle\'s on at camp, if anyone is passing. Wipe your feet. It\'s sand. Wipe them anyway.', 'Someone left a fish on my bench. Whoever you are: thank you, and please stop.'], { folk: 'nana' });
add('folk', ['New titles up on the bounty board! Come and see who is a hero! It is mostly me.', 'Nana says I am not allowed to sell maps. These are not maps. They are drawings of places.'], { folk: 'pip' });
add('folk', ['The lamp needs oil, the stairs need sweeping and I need a younger back.'], { folk: 'fitch' });
add('folk', ['Mooring fees are due at Port Barnacle. Yes, you. Yes, even you.', 'Free port, free port. Free to leave, anyway.'], { folk: 'odessa' });
add('folk', ['Fittings in at the boatwright\'s! Sails, lanterns, a keel that will not let you down. Mostly.'], { folk: 'tully' });
add('folk', ['Fresh fish! Fish so fresh they are still arguing!'], { folk: 'marisol' });
add('folk', ['Stew\'s on at the Soggy Biscuit. Biscuits are soggy. As is tradition.'], { folk: 'barnaby' });
add('folk', ['Chowder at Stiltwick for anyone who comes up the ladders hungry. Which is everyone.'], { folk: 'wren' });
add('folk', ['Gerald says the tide is coming. Gerald is usually right. Gerald is a crab.'], { folk: 'gus' });
add('folk', ['The lanterns are lit in Lanternroot. Mind your heads on the roots, surfacefolk.'], { folk: 'flicker' });

// ---------------------------------------------------------------- the world turning
add('night', [
  'Sun\'s down. Lanterns on, everyone. The beaches get odd at night.',
  'Night already? I had plans. They were mostly lunch.',
  'Getting dark. The planet\'s up. Mind the cold lanterns on the beaches.',
  'Nightfall. If you hear singing from the surf, it is not for you. Keep walking.',
  'Lighthouse beam is sweeping. Night\'s here. Home is that way, mostly.',
]);
add('dawn', [
  'Morning! The sea looks like somebody polished it.',
  'Sunrise over Emberpeak. Every morning I forget, and every morning it gets me.',
  'Dawn. The ghosts are gone and the gulls are back. Not sure which is worse.',
  'Up with the sun. Unlike Wim, who is up with the noon.',
]);
add('tideLow', [
  'Tide\'s going out! The Stepping Sands are up. Walk across while you can.',
  'Planet\'s swinging low. The reef is out of the water. Look at all those crabs.',
  'Low tide! The Marigold\'s lying dry. If you are going in, go now.',
  'Water\'s draining off the shoals. Watch your keel, the sandbars are back.',
  'Low tide, and something glints on the Stepping Sands. Shovels ready.',
]);
add('tideHigh', [
  'Here comes the sea again! Get off the sandbars!',
  'Tide\'s pouring back in. Fast. Do not be on the reef. I was on the reef.',
  'The sea is back. Somebody\'s boots are floating past me.',
  'High water again. The Marigold is underwater and very sulky about it.',
]);
add('storm', [
  'Storm front coming in from {site}! Reef your sails!',
  'Black sky over {site}. Waterspouts. Big ones. Get to harbour or ride it out.',
  'Lightning on the water by {site}. My hair is standing up and I am indoors.',
  'Storm\'s rolling in. If you want stormglass, go out in it. If you want to live, do not.',
]);
add('stormEnd', [
  'Storm\'s blown through. The sea is glittering like nothing happened.',
  'Sky\'s clear again. Anyone seen my bucket? Big storm. Small bucket.',
  'That storm\'s gone. Rainbow over the Atoll. Worth it.',
]);
add('rare', [
  'There\'s a {rare} near {place}! Shiny one! Go go go!',
  'Saw a {rare} by {place}. It looked at me. I left.',
  'Rare {rare} up near {place}. If you hunt it, tell me how it went from a safe distance.',
  'Heads up: {rare} spotted at {place}. Big. Gleaming. Rude.',
]);
add('hapStart', [
  '{hap} at {site}! Who\'s coming?',
  'Something\'s going on at {site}. {hap}! I\'m heading there.',
  '{hap}! {site}! Everybody who can swing a sword, now\'s the time.',
  'Anyone near {site}? {hap}. They need hands.',
  'Look at the sky over {site}: that flare means {hap}. On my way.',
]);
add('hapWon', [
  'We did it! {hap} done. Good work out there, castaway.',
  'That\'s {hap} sorted. Couldn\'t have done it without you.',
  '{hap}: won! Drinks on Barnaby. He does not know that yet.',
  'Ha! {hap} is over and we are all still here. Nice swinging.',
]);
add('hapLost', [
  '{hap} slipped away from us. Next time.',
  'Lost that one. {hap} got the better of us today.',
  'Too slow on {hap}. The sea wins some.',
  '{hap} is over. Not our finest hour. Back to the fire.',
]);
add('caught', [
  'HELP! The ghosts have got me in the surf at {site}! Their hands are so cold!',
  'Anybody?! {site}! Lanterns everywhere and they will not let go of my boots!',
  'I am stuck in the Ghost Tide at {site}. This is not a joke. Somebody bring a sword. Or two.',
]);
add('freed', [
  'You pulled me out of the surf! I owe you a fish. A big one. With a hat.',
  'Free! My boots are full of sea and I have never been happier. Thank you, castaway!',
  'They let go! You did that! I am buying the chowder at Stiltwick for a week.',
]);
add('fitted', [
  'Is that a {item} on the Sandpiper? She looks proper now.',
  'Saw your boat at the dock. {item}! Fancy. Race you to the Port.',
  'Tully says you bought a {item}. He would not stop smiling about it.',
]);
add('sailorDing', [
  'Ding! Level {level}! The sea fears me now. Slightly.',
  'Level {level}! Somebody tell Pip, I want a title.',
  'Just hit {level}. Celebrating with a coconut.',
]);

// ---------------------------------------------------------------- spoken to you
add('boss', [
  'Did you just take down {boss}? Castaway, that was something!',
  '{boss} is down! I heard it from here!',
  'You beat {boss}? Pip is going to need a bigger board.',
  'Word on the water: {boss} is beaten. By you! Grats!',
]);
add('ding', [
  'Grats on {level}, castaway!',
  'Level {level}? You are going to need a bigger boat. Tully has some.',
  'Ding! Welcome to {level}. The crabs have been warned.',
  'Look at you, level {level}. I remember when you washed up.',
  'Grats! {level} already. Save some sea for the rest of us.',
]);
add('death', [
  'Ouch, that looked rough. The tide always brings you back.',
  'Washed up again? Happens to all of us. Mostly to Wim.',
  'Shake it off, castaway. Nana\'s fire is warm.',
  'Saw that. You\'ll get it next time. Eat a coconut first.',
]);
add('discover', [
  'First time at {place}? Lovely, isn\'t it. Watch out for the locals.',
  'Ooh, you found {place}. Mark it on your map.',
  '{place}! I remember my first time there. I fell in.',
  'Welcome to {place}, castaway. Wipe your feet.',
]);
add('greet', [
  'Hey there, castaway! Fair winds!',
  'Oh, hello! Nice to see a face that isn\'t a crab.',
  '*waves from the deck*',
  'Ahoy! Lovely day for it.',
  'Hullo! Mind the gulls, they\'re in a mood.',
  '*tips a hat*',
  'Well met, sailor! Where are you bound?',
]);
add('questDone', [
  'Heard you finished {quest}. The whole archipelago\'s talking.',
  '{quest}, done? You don\'t hang about, do you.',
  'Word is you sorted {quest}. Nana\'s very proud. She won\'t say so.',
]);

export const LINES: readonly LineDef[] = out;

// ---------------------------------------------------------------- the hero's six quick replies
export type QuickId = 'wave' | 'thanks' | 'where' | 'hand' | 'news' | 'joke';
export interface Quick { id: QuickId; label: string }
export const QUICK: readonly Quick[] = [
  { id: 'wave', label: 'Wave' },
  { id: 'thanks', label: 'Thanks!' },
  { id: 'where', label: 'Which way?' },
  { id: 'hand', label: 'Need a hand?' },
  { id: 'news', label: 'Any news?' },
  { id: 'joke', label: 'Tell a joke' },
];

/** What the hero says for each. {place} is where they are headed (the tracked quest). */
export const MINE: Record<Exclude<QuickId, 'joke'>, string> = {
  wave: '*wave*',
  thanks: 'Thanks, friend!',
  where: 'Which way to {place}?',
  hand: 'Anyone need a hand?',
  news: 'Any news?',
};
export const JOKES: readonly string[] = [
  'Why do crabs never share? Because they\'re shellfish.',
  'What did the ocean say to the shore? Nothing. It just waved.',
  'Why did the gull fly over the sea? Because if it flew over the bay it\'d be a bagel.',
  'What do sea monsters eat? Fish and ships.',
  'Why don\'t jellies ever win at cards? They\'re easy to see through.',
  'How does a lighthouse keeper stay in shape? Lots of stair-ups.',
];

export const ANSWERS: Record<QuickId, readonly string[]> = {
  wave: ['*waves back*', 'Ahoy there!', 'Oh, hello! Lovely sword.', 'A wave! Haven\'t had one of those since the last tide.', '*tips a hat*', '*waves with both arms, nearly falls in*', 'Fair winds, castaway!'],
  thanks: ['Any time.', 'Don\'t mention it. Really. I\'ll get a reputation.', 'Thank the tide, not me.', 'You\'d do the same.', 'No trouble at all.', 'Pass it on, castaway.'],
  where: [
    '{place}? That\'s {dir} of you, {dist} or so.',
    'Head {dir}, {dist}. If you hit a whale, you\'ve gone too far.',
    '{place}: {dir}, {dist}. Follow the gold marker, it never lies.',
    'Oh, {place}! {dir}. {dist}. Mind the Snapjaws on the way.',
    'Go {dir}, about {dist}. Keep the planet over your left shoulder. Or right. One of them.',
  ],
  hand: ['Kind of you! I\'ve got this one, but stay close.', 'Thanks, but I\'m only resting my legs.', 'If you see a spare oar, that\'d do it.', 'Bless you. I\'m just waiting on Nana\'s tea.', 'Not today, but I\'ll shout if I\'m in a pickle.', 'Always glad of company on the water.'],
  news: ['Quiet out here. Suspiciously quiet.', 'Nothing much. Gulls are being gulls.', 'Odessa put the mooring fees up again. That\'s all the news there is.', 'Heard Tully has new fittings in at Port Barnacle.', 'Tide turns in a bit. Other than that, just sun.'],
  joke: ['Ha! I\'m telling Barnaby that one.', '*groans*', 'That\'s terrible. Tell it again at the fire.', '*laughs into a sleeve*', 'My gran told that one. Better.', 'Oh no. Oh, that\'s good. No, it\'s bad. It\'s good.', '*snorts seawater*'],
};
/** A busy one asked if they need a hand. {foe} is what they fight. */
export const BUSY: readonly string[] = ['Little busy with this {foe}! Yes! A hand!', 'Bit of a {foe} situation here, come quick!', 'Ha! Watch this {foe} go flying. Then help.'];
