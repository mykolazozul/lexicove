// A short story to try the reader without an account (/reader/demo): written for Lexicove, so
// anyone may read it. It opens in the real reader (a tap translates a word in its sentence);
// saving words asks for an account.

import type { ReaderDoc } from '../../stores/reader'

export const DEMO_ID = 'demo'

const PAGES = [
  [
    '## The Lighthouse Keeper’s Cat',
    'Every evening, when the sun sank behind the grey hills, old Marta climbed the narrow stairs of the lighthouse. She carried a lamp, a thermos of tea and a notebook full of the ships she had seen.',
    'Her cat, Pepper, always went first. He was a curious animal with one torn ear and a habit of staring at the sea as if he expected it to answer him.',
    'That autumn the weather turned rough. Storms arrived without warning, and the fishing boats stayed close to the harbour. Marta polished the great lens twice a day, because a dirty lens meant a weak light, and a weak light could cost a life.',
  ],
  [
    '## A Light in the Fog',
    'One night the fog was so thick that Marta could barely see her own hands. The foghorn moaned every thirty seconds, and the waves crashed against the rocks below.',
    'Suddenly Pepper jumped onto the window sill and began to hiss. Marta wiped the glass and squinted into the darkness. Far away, a tiny green light was drifting towards the reef.',
    '“A small boat,” she whispered. “And they have no idea where they are.”',
    'She grabbed the old signal lamp and flashed a warning: three short, three long, three short. For a long moment nothing happened. Then the green light hesitated, turned slowly, and moved away from the rocks.',
  ],
  [
    '## Morning',
    'At dawn a young fisherman knocked on the lighthouse door. He was soaked and exhausted, but he was smiling.',
    '“I was completely lost,” he admitted. “Your signal saved my boat. How did you even notice me?”',
    'Marta laughed and pointed at the cat, who was washing his paws as if nothing remarkable had happened. “I didn’t,” she said. “He did.”',
    'From that day on, the fishermen left a small fish on the lighthouse steps every Friday. Pepper accepted the gift with great dignity, and Marta wrote a new line in her notebook: the night the cat kept the light.',
  ],
]

/** The story as a reader document of typed pages ("## " starts a heading, as in src/lib/reader/ocr.ts). */
export const DEMO_DOC: ReaderDoc = {
  id: DEMO_ID,
  user_id: '',
  title: 'The Lighthouse Keeper’s Cat',
  author: 'Lexicove',
  kind: 'photos',
  lang: 'en',
  source_url: null,
  place: 'device',
  file_path: null,
  size_bytes: 0,
  pages: PAGES.map((paragraphs) => ({ paragraphs, confidence: 1 })),
  progress: {},
  words_added: 0,
  later: [],
  created_at: '2026-12-13T00:00:00Z',
  opened_at: '2026-12-13T00:00:00Z',
}
