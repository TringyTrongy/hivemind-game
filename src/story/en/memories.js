// Keepsakes, found in corners. `of` is whose they were.
const m = (deck, of, title, ...lines) => ({ deck, of, title, lines });

export const MEMORIES = {
  'mem.kettle': m(1, 'jiayi', 'Kettle, still warm', 'The switch sticks, so you have to stand and hold it.', 'That was how she started talking to the tank.'),
  'mem.report': m(1, 'bastien', 'Report form, second copy', '"Crack, low, starboard side, 14 cm."', 'Under it, in different ink: "19 cm."', 'Under "action taken" there is a coffee ring.'),
  'mem.tape': m(1, 'oddny', 'Cassette, side B', 'Four notes, then nine seconds of nothing.', 'On the label: "Not nothing. It\'s waiting."'),

  'mem.candles': m(2, 'dragan', 'Box of candles', 'Bought for a blackout in 2009. Eleven left.', 'On the lid he has done the sum for nineteen', 'and then crossed the sum out.'),
  'mem.sock': m(2, 'ewan', 'One grey sock', 'The heel is very nearly good.', 'There is a note pinned to it: "Pilar, look!"'),
  'mem.letter': m(2, 'marisol', 'Letter, washed twice', '"Dear Dragan, there is a cafe for sale in Arequipa."', '"It needs somebody who burns the rice."', 'The question at the end has washed out.'),

  'mem.chalk': m(3, 'ruta', 'Stub of chalk', 'She ticks each bearing when she has listened to it.', 'Sixteen years of ticks, and one question mark.', 'The question mark is from the day of the dive.'),
  'mem.radio': m(3, 'abel', 'Note of hand, one radio', '"I, Abel, LEND Hollis one radio." Signed by both.', 'Witnessed by Ewan, whose signature trails off.'),
  'mem.photo': m(3, 'desta', 'Photo from a locker door', 'Lagos. Two men in wedding suits, one bicycle.', 'On the back: "To my brothers. SHARE IT."'),

  'mem.present': m(4, 'sione', 'Watch in a paper bag', 'Good to fifty metres, the box says.', 'Scratched on the back with a nail:', '"NILO 19. NOW YOU HAVE NO EXCUSE."'),
  'mem.biscuit': m(4, 'ottilie', 'Dog collar, yellow', 'The first Biscuit was a dog, in Kiel.', 'She keeps the collar looped on the left joystick.'),
  'mem.bet': m(4, 'rui', 'Page from a tally book', '"ONE: Bastien. MANY: Rui. Twenty, by Christmas."', 'Someone has added a third column, headed "US".', 'It isn\'t in anybody\'s handwriting.'),

  'mem.chess': m(5, 'halvard', 'Notes in a bulldog clip', '"e4." "c5. The fish says hello."', '"Nf3. Are you eating?" "d6. Yes, Mum."', 'The last one says "Nxd4. Your move."'),
  'mem.logbook': m(5, 'lindiwe', 'Lookout\'s log', '"01:10, lights below, port side. Reported."', '"02:05, same. Reported. Told: reflections."', '"02:50, same. I waved."'),
  'mem.glove': m(5, 'joaquim', 'Left glove, worn through', 'This is the hand that works the lever.', 'Since the haul he has worked it with the right.', 'He keeps the glove. He won\'t put it on.'),

  'mem.ring': m(6, 'cosmin', 'Ring on a key hook', 'It hangs behind the chart room key,', 'where only an officer would find it.', 'Everyone aboard has found it.'),
  'mem.apology': m(6, 'hanneke', 'Index cards, numbered', '"1. It is not an animal. 2. It is part of one."', '"3. We have the smaller part."', '"4. Ask her again. 5. Ask her again."'),
  'mem.coat': m(6, 'captain', 'Captain\'s coat, left pocket', 'A fishing licence for the river Tisza.', 'A list of ninety-eight names, with birthdays,', 'soft from being taken out and folded back.'),

  'mem.crewlist': m(7, 'anselm', 'Crew list, moon pool copy', 'Ninety-eight names, typed.', 'Somebody has been ticking them off in pencil', 'as they came down the stairs.'),
  'mem.stool': m(7, 'anselm', 'Three-legged stool', 'One leg is short. He has wedged it', 'with a folded page of standing orders:', '"Doors to be opened on instruction only."'),
  'mem.ping': m(7, null, 'Speaker from the frame', 'One ping an hour, to say that it was working.', 'In all that water it was the only thing', 'that ever spoke first.'),
};
