// The ship's speakers. Winifred Tan, until she isn't. `stolen` marks the ones you say with her mouth.
const w = (...lines) => ({ lines, mood: 'calm' });
const worried = (...lines) => ({ lines, mood: 'uneasy' });
const scared = (...lines) => ({ lines, mood: 'afraid' });
const stolen = (...lines) => ({ lines, mood: 'stolen' });

export const SPEAKER = 'Radio room';

export const INTERCOM = {
  'pa.tank.1': w('Midnight, all decks. Watch change is done.', 'Nilo Dacanay is nineteen. Mess deck, if you like cake.'),
  'pa.tank.2': w('Wet lab, bridge. You\'ve a low water alarm.', 'Could somebody look at it, please?'),
  'pa.tank.3': worried('Wet lab, this is the bridge. Pick up, please.'),
  'pa.tank.4': worried('Would the night shift ring the bridge.', 'Any of you. Thank you.'),
  'pa.tank.5': worried('Security to the wet lab, just to look.', 'There\'s cake after.'),

  'pa.quarters.1': w('Crew are reminded that the dryer is not a cupboard.'),
  'pa.quarters.2': w('Weather: north-westerly nine, sea rough.', 'Still thirty-one hours out. Hold on to your tea.'),
  'pa.quarters.3': worried('If you see water in a corridor, ring me.', 'Don\'t follow it. Ring me.'),
  'pa.quarters.4': worried('All crew to stay in twos, please.', 'That\'s from the captain. Twos.'),
  'pa.quarters.5': scared('Crew deck, bridge. Crew deck. Dragan?', 'Would somebody in the mess pick up the phone.'),

  'pa.engine.1': worried('Engine room, bridge. We heard shouting.', 'Ruta, tell me that was you.'),
  'pa.engine.2': worried('Anyone below deck three, come up.', 'Leave your tools.'),
  'pa.engine.3': scared('Fire on the lower platforms. This is not a drill.', 'I know I always say that. It isn\'t.'),
  'pa.engine.4': scared('All decks. That was the engine.', 'Stay where you are. We\'re going to the small motor.'),
  'pa.engine.5': scared('I\'m going to read the watch list.', 'When you hear your name, ring me. Arul Selvam.'),

  'pa.hold.1': worried('Hold party, keep your lamps on the water.', 'Don\'t put them out for any reason.'),
  'pa.hold.2': worried('Second mate, the chief mate is asking after you.', 'He says it\'s an operational question.'),
  'pa.hold.3': worried('Would whoever is humming on this line', 'please get off this line.'),
  'pa.hold.4': scared('Haru, your pumps have stopped.', 'Haru. Your pumps.'),
  'pa.hold.5': scared('I\'ve nobody below the main deck.', 'If you can hear this, knock on something.'),

  'pa.weather.1': worried('Muster on the weather deck. Clip on.', 'Bríd will count you.'),
  'pa.weather.2': scared('Don\'t let in anybody who won\'t talk.', 'Don\'t let in anybody who won\'t stop.'),
  'pa.weather.3': worried('Lookout, I\'ve written it down properly this time.', 'Lights, both sides, keeping up. I believe you.'),
  'pa.weather.4': scared('Mayday, mayday, mayday. Motor vessel Perpetua.', 'Ninety-eight aboard. I\'ll confirm that number.'),
  'pa.weather.5': scared('If you\'re on deck, don\'t come to the bridge.', 'I\'m sorry. The captain has locked the stair.'),

  'pa.bridge.1': scared('This is Winifred. I\'m still here.', 'I\'ll read the names again, in case.'),
  'pa.bridge.2': scared('There\'s somebody outside my door.', 'They\'ve a very nice voice. I\'m not opening it.'),
  'pa.bridge.3': stolen('Good evening, all decks. This is Winifred.', 'It\'s all right now. You can put the lamps out.'),
  'pa.bridge.4': stolen('All hands, all hands. Come down, please.', 'Leave your coats. You won\'t need your coats.'),
  'pa.bridge.5': stolen('Our speed is seventeen knots. There is no engine.', 'Isn\'t that kind.'),

  'pa.hands.1': stolen('All hands to the moon pool, please.', 'Mind the step. It catches everyone.'),
  // The roll call. Names come from the people really taken; without them, the second version is read.
  'pa.hands.2': { mood: 'stolen', lines: ['{n1}. Here. {n2}. Here.', '{n3}. Here. {n4}. Here.'], without: ['I am going to read the names now.', 'You needn\'t ring. I can hear you.'], needs: 4 },
  'pa.hands.3': stolen('This is Perpetua, closing down this channel.', 'Thank you. It was lovely to hear from you all.'),
};
