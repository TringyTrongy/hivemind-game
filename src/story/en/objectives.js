// lo: while it has few words (stages 0 and 1). hi: later. plain: for the map screen.
const o = (lo, hi, plain) => ({ lo, hi, plain });

export const OBJECTIVES = {
  'obj.tank.out': o('out.', 'Out.', 'Break the cracked glass low in the tank and get out.'),
  'obj.tank.eat': o('find a warm one.', 'Find someone alone.', 'Find someone alone, grab them, and pull them into your body.'),
  'obj.tank.duct': o('small dark way.', 'The way through the wall.', 'Pull off the grating and go through the vent.'),
  'obj.tank.door': o('past the gun. up.', 'Past the gun, and up.', 'Get past the guard and up to the crew deck.'),

  'obj.quarters.in': o('past the beds. quiet.', 'Past the sleepers.', 'Find a way through the crew deck.'),
  'obj.quarters.thread': o('one string. one head.', 'Be somebody.', 'Thread someone: aim at them and hold the thread button.'),
  'obj.quarters.card': o('orange card.', 'Be the one with the orange card.', 'Walk someone who wears orange through the orange door.'),
  'obj.quarters.down': o('down. to the beat.', 'Down, to the thing that beats.', 'Reach the ladder to the engine room.'),

  'obj.engine.surge': o('through the boards.', 'Through the boards.', 'Surge through the planks.'),
  'obj.engine.valves': o('two wheels. both.', 'Two valves. Close them both.', 'Close the two fuel valves.'),
  'obj.engine.stop': o('stop the beat.', 'Stop the heart.', 'Pull the engine stop lever.'),
  'obj.engine.out': o('down. water.', 'Follow the smell of water.', 'Get down to the flooded hold.'),

  'obj.hold.dim': o('past the small suns.', 'Go dark, and past their suns.', 'Dim to get past the arc lamps.'),
  'obj.hold.breaker': o('big switch.', 'Put out their suns.', 'Reach the breaker and cut the arc lamps.'),
  'obj.hold.water': o('more water.', 'Let the sea in further.', 'Open the sea valve, so that you can swim higher.'),
  'obj.hold.hum': o('who hums?', 'Find the one who hums.', 'Find the old pressure chamber at the far end of the hold.'),

  'obj.dive.down': { crew: true, ...o('Down the wire, to the ledge.', 'Down the wire, to the ledge.', 'Walk the suit down to the ledge.') },
  'obj.dive.frame': { crew: true, ...o('Find the frame.', 'Find the frame.', 'Follow the ledge to the listening station.') },
  'obj.dive.hook': { crew: true, ...o('Hook the line on the frame.', 'Hook the line on the frame.', 'Fix the line to the frame.') },

  'obj.weather.chorus': o('two heads. two strings.', 'Be two people.', 'Thread a second person without letting go of the first.'),
  'obj.weather.levers': o('two levers. same time.', 'Two levers, one moment.', 'Put a person at each lever and pull both together.'),
  'obj.weather.crane': o('the long arm.', 'Move the arm that lifted me.', 'Use the crane to bridge the gap to the tower.'),
  'obj.weather.up': o('up. warm window.', 'Up, to the lit window.', 'Climb the tower to the bridge.'),

  'obj.bridge.radio': o('find the voice.', 'Find the voice.', 'Reach the radio room and use the microphone.'),
  'obj.bridge.suit': o('open the iron one.', 'Get her out of the iron.', 'Beat the diving suit: pull its hose, or drop something heavy on it.'),
  'obj.bridge.door': o('red door.', 'The red door.', 'Get through the red door to the bridge.'),
  'obj.bridge.helm': o('turn to home.', 'Two-six-five. Home.', 'Take the wheel and turn the ship west.'),
  'obj.bridge.down': o('down. door in the floor.', 'Down, to the door in the floor.', 'Go down through the ship to the moon pool.'),

  'obj.hands.gather': o('all of them.', 'All hands.', 'Thread everyone still alive aboard.'),
  'obj.hands.doors': o('all pull.', 'Everyone on the chains.', 'Have everyone pull the chains to open the moon pool.'),
  'obj.hands.choose': o('hold. or let go.', 'Hold on, or let go.', 'Swim down holding your threads, or release them first.'),
};
