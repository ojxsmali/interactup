// Challenge links hold a position in this list, so new topics go at the end.
export const TOPICS = [
  'Your hostel room is now a museum. Give the tour.',
  'Convince us that Monday is the best day.',
  'The worst advice you ever followed.',
  'Sell us a broken umbrella.',
  'One thing your city does better than any other.',
  'Explain cricket to an alien.',
  'You have one minute with your 10-year-old self.',
  'Should attendance be compulsory?',
  'The day everything went wrong and it was fine.',
  'Chai or coffee? End the debate.',
  'A small habit that changed your week.',
  'Your phone just resigned. Read its letter.',
]

export function anotherTopic(current) {
  const rest = TOPICS.filter(t => t !== current)
  return rest[Math.floor(Math.random() * rest.length)]
}
